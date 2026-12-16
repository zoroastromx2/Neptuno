"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BallCollider,
  RigidBody,
  useBeforePhysicsStep,
} from "@react-three/rapier";
import {
  MathUtils,
  Matrix4,
  Quaternion,
  Vector3,
  type PerspectiveCamera,
} from "three";
import {
  ADAMS_RING_RADIUS_WORLD,
  KM_PER_UNIT,
  MAGNETIC_EQUATORIAL_FIELD_NT,
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_MU_WORLD,
  NEPTUNE_RADIUS_WORLD,
  PROBE_TIME_SCALE,
  computeMagneticFluxAtProbe,
  getNeptuneSurfaceRadius,
  getProbeMuWorld,
} from "@/math/neptuneConstants";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { isTextInput } from "@/lib/format";
import {
  probeNavState,
  type ProjectedMarker,
} from "@/math/probeNavState";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "../scene/SceneContext";
import { ReconProbeModel } from "../scene/ReconProbeModel";

const MAIN_THRUST = 7.5;
const STRAFE_THRUST = 4.2;
const TORQUE_STRENGTH = 2.4;
const SAS_MAX_FORCE = 9.0;
const SAS_MAX_TORQUE = 4.5;
const SAS_ANGULAR_EPS = 0.005;
const SAS_VELOCITY_EPS = 0.001;
const SAS_VISUAL_ANGULAR = 0.35;
const SAS_VISUAL_VELOCITY = 0.006;
const ADAMS_RING_RADIUS = ADAMS_RING_RADIUS_WORLD;
const NEPTUNE_EQ_RADIUS = NEPTUNE_RADIUS_WORLD;
const CONTROL_CODES = new Set([
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "KeyQ",
  "KeyE",
  "KeyX",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ArrowUp",
  "ArrowDown",
]);

const _pos = new Vector3();
const _vel = new Vector3();
const _angVel = new Vector3();
const _quat = new Quaternion();
const _localDir = new Vector3();
const _force = new Vector3();
const _torque = new Vector3();
const _rHat = new Vector3();
const _angMom = new Vector3();
const _tangent = new Vector3();
const _vCirc = new Vector3();
const _velErr = new Vector3();
const _defaultOrbitNormal = new Vector3(0, 1, 0)
  .applyQuaternion(NEPTUNE_GROUP_QUATERNION)
  .normalize();

const _chaseTargetPos = new Vector3();
const _chaseLookPoint = new Vector3();
const _smoothedLookPoint = new Vector3();
const _desiredUp = new Vector3();
const _smoothedUp = new Vector3(0, 1, 0);
const _localVel = new Vector3();
const _invProbeQuat = new Quaternion();
const _lagOffset = new Vector3();

const _camForward = new Vector3();
const _projPoint = new Vector3();
const _velDir = new Vector3();
const _retroDir = new Vector3();

function projectDirectionToMarker(
  origin: Vector3,
  unitDir: Vector3,
  camera: PerspectiveCamera,
  camForward: Vector3,
  out: ProjectedMarker,
): void {
  const dotForward = camForward.dot(unitDir);
  out.inFront = dotForward > 0.02;

  _projPoint.copy(origin).addScaledVector(unitDir, 200).project(camera);

  let sx = _projPoint.x;
  let sy = _projPoint.y;

  if (!out.inFront) {
    sx = -sx;
    sy = -sy;
  }

  const onScreen =
    out.inFront &&
    Math.abs(sx) <= 0.94 &&
    Math.abs(sy) <= 0.92;
  out.onScreen = onScreen;

  if (onScreen) {
    out.xPct = sx * 0.5 * 100 + 50;
    out.yPct = (0.5 - sy * 0.5) * 100;
    out.edgeAngleDeg = 0;
    return;
  }

  const len = Math.hypot(sx, sy) || 1;
  const nx = sx / len;
  const ny = sy / len;
  const scale = 0.88 / Math.max(Math.abs(nx), Math.abs(ny), 0.001);
  const cx = Math.max(-0.9, Math.min(0.9, nx * scale));
  const cy = Math.max(-0.88, Math.min(0.88, ny * scale));
  out.xPct = cx * 0.5 * 100 + 50;
  out.yPct = (0.5 - cy * 0.5) * 100;
  out.edgeAngleDeg = (Math.atan2(-ny, nx) * 180) / Math.PI;
}

export function ReconProbePhysics() {
  const { probeBodyRef, neptuneGroupRef } = useSceneSystem();
  const camera = useThree(
    (state) => state.camera,
  ) as PerspectiveCamera;
  const cameraMode = useSimStore((state) => state.cameraMode);
  const updateProbeTelemetry = useSimStore(
    (state) => state.updateProbeTelemetry,
  );
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;

  const probeStart = useMemo(() => {
    const radius = ADAMS_RING_RADIUS + 2.0;
    const theta = 0.18;
    const speed = Math.sqrt(NEPTUNE_MU_WORLD / radius);
    const position = new Vector3(
      Math.cos(theta) * radius,
      0.35,
      Math.sin(theta) * radius,
    ).applyQuaternion(NEPTUNE_GROUP_QUATERNION);
    const velocity = new Vector3(
      -Math.sin(theta) * speed,
      0,
      Math.cos(theta) * speed,
    ).applyQuaternion(NEPTUNE_GROUP_QUATERNION);
    const orientation = new Quaternion().setFromRotationMatrix(
      new Matrix4().lookAt(
        new Vector3(0, 0, 0),
        velocity.clone().normalize(),
        _defaultOrbitNormal,
      ),
    );
    return {
      position: position.toArray() as [number, number, number],
      velocity: velocity.toArray() as [number, number, number],
      quaternion: orientation.toArray() as [
        number,
        number,
        number,
        number,
      ],
    };
  }, []);

  const keysRef = useRef<Set<string>>(new Set());
  const autoStabilizeRef = useRef(false);
  const thrustVisualRef = useRef(0);
  const sasFiringVisualRef = useRef(false);
  const chaseInitializedRef = useRef(false);
  const lastTelemetryFlushRef = useRef(0);
  const physicsTimeScaleRef = useRef(1);

  useEffect(() => {
    probeNavState.autoStabilize = false;
    autoStabilizeRef.current = false;
    keysRef.current.clear();
  }, []);

  useEffect(() => {
    keysRef.current.clear();
  }, [cameraMode]);

  useEffect(() => {
    if (
      cameraMode !== "PILOT_PROBE" &&
      chaseInitializedRef.current
    ) {
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - 45) > 0.05) {
        camera.fov = 45;
        camera.updateProjectionMatrix();
      }
      neptuneAudio.setThrustLevel(0);
      chaseInitializedRef.current = false;
    }
  }, [camera, cameraMode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        cameraModeRef.current !== "PILOT_PROBE" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }
      if (event.code === "KeyX" && !event.repeat) {
        autoStabilizeRef.current = !autoStabilizeRef.current;
        probeNavState.autoStabilize =
          autoStabilizeRef.current;
        neptuneAudio.playUiClick(
          autoStabilizeRef.current ? "select" : "toggle",
        );
      }
      if (CONTROL_CODES.has(event.code)) {
        event.preventDefault();
        keysRef.current.add(event.code);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.code);
    };
    const handleBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  useEffect(() => {
    return () => {
      probeBodyRef.current = null;
      keysRef.current.clear();
      probeNavState.autoStabilize = false;
      probeNavState.stabilizerFiring = false;
      probeNavState.manualThrustLevel = 0;
      neptuneAudio.setThrustLevel(0);
    };
  }, [probeBodyRef]);

  useBeforePhysicsStep(() => {
    const body = probeBodyRef.current;
    if (!body) {
      return;
    }

    const translation = body.translation();
    const rotation = body.rotation();
    const linear = body.linvel();
    const angular = body.angvel();
    _pos.set(translation.x, translation.y, translation.z);
    _quat.set(rotation.x, rotation.y, rotation.z, rotation.w);
    _vel.set(linear.x, linear.y, linear.z);
    _angVel.set(angular.x, angular.y, angular.z);

    body.resetForces(false);
    body.resetTorques(false);

    const store = useSimStore.getState();
    const desiredTimeScale =
      store.cameraMode === "PILOT_PROBE"
        ? PROBE_TIME_SCALE
        : store.simRateSecPerSec;
    const currentTimeScale = physicsTimeScaleRef.current;
    if (
      Number.isFinite(desiredTimeScale) &&
      desiredTimeScale > 0 &&
      desiredTimeScale !== currentTimeScale
    ) {
      const scaleRatio = desiredTimeScale / currentTimeScale;
      physicsTimeScaleRef.current = desiredTimeScale;
      body.setLinvel(
        {
          x: linear.x * scaleRatio,
          y: linear.y * scaleRatio,
          z: linear.z * scaleRatio,
        },
        true,
      );
      body.setAngvel(
        {
          x: angular.x * scaleRatio,
          y: angular.y * scaleRatio,
          z: angular.z * scaleRatio,
        },
        true,
      );
      _vel.multiplyScalar(scaleRatio);
      _angVel.multiplyScalar(scaleRatio);
    }
    const activeMuWorld = getProbeMuWorld(
      physicsTimeScaleRef.current,
    );

    const mass = body.mass();
    const r2 = _pos.lengthSq();
    const dist = Math.sqrt(r2);
    _force.set(0, 0, 0);
    _torque.set(0, 0, 0);

    if (r2 > NEPTUNE_EQ_RADIUS * NEPTUNE_EQ_RADIUS * 0.9) {
      const invR3 = 1.0 / (r2 * dist);
      _force
        .copy(_pos)
        .multiplyScalar(-(activeMuWorld * mass) * invR3);
    }

    const isPiloting =
      cameraModeRef.current === "PILOT_PROBE";
    if (!isPiloting) {
      body.addForce(_force, true);
      thrustVisualRef.current = 0;
      sasFiringVisualRef.current = false;
      return;
    }

    const keys = keysRef.current;
    const fwd =
      (keys.has("KeyW") ? 1 : 0) -
      (keys.has("KeyS") ? 1 : 0);
    const strafe =
      (keys.has("KeyD") ? 1 : 0) -
      (keys.has("KeyA") ? 1 : 0);
    const vert =
      (keys.has("Space") ? 1 : 0) -
      (keys.has("ShiftLeft") || keys.has("ShiftRight")
        ? 1
        : 0);
    const roll =
      (keys.has("KeyQ") ? 1 : 0) -
      (keys.has("KeyE") ? 1 : 0);
    const pitch =
      (keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("ArrowDown") ? 1 : 0);
    const hasManualInput =
      fwd !== 0 ||
      strafe !== 0 ||
      vert !== 0 ||
      roll !== 0 ||
      pitch !== 0;

    if (hasManualInput && autoStabilizeRef.current) {
      autoStabilizeRef.current = false;
      probeNavState.autoStabilize = false;
    }

    let throttle = 0;
    let sasActiveBurn = false;

    if (hasManualInput) {
      if (fwd !== 0) {
        _localDir.set(0, 0, -fwd).applyQuaternion(_quat);
        _force.addScaledVector(
          _localDir,
          MAIN_THRUST * mass,
        );
        throttle = 1;
      }
      if (strafe !== 0) {
        _localDir.set(strafe, 0, 0).applyQuaternion(_quat);
        _force.addScaledVector(
          _localDir,
          STRAFE_THRUST * mass * 0.65,
        );
        _localDir.set(0, 1, 0).applyQuaternion(_quat);
        _torque.addScaledVector(
          _localDir,
          -strafe * TORQUE_STRENGTH * mass,
        );
        throttle = Math.max(throttle, 0.65);
      }
      if (vert !== 0) {
        _localDir.set(0, vert, 0).applyQuaternion(_quat);
        _force.addScaledVector(
          _localDir,
          STRAFE_THRUST * mass,
        );
        throttle = Math.max(throttle, 0.7);
      }
      if (roll !== 0) {
        _localDir.set(0, 0, 1).applyQuaternion(_quat);
        _torque.addScaledVector(
          _localDir,
          roll * TORQUE_STRENGTH * 0.9 * mass,
        );
        throttle = Math.max(throttle, 0.45);
      }
      if (pitch !== 0) {
        _localDir.set(1, 0, 0).applyQuaternion(_quat);
        _torque.addScaledVector(
          _localDir,
          pitch * TORQUE_STRENGTH * 0.75 * mass,
        );
        throttle = Math.max(throttle, 0.4);
      }
    } else if (
      autoStabilizeRef.current &&
      dist > NEPTUNE_EQ_RADIUS * 1.04
    ) {
      const angSpeed = _angVel.length();
      if (angSpeed > SAS_ANGULAR_EPS) {
        _torque.copy(_angVel).multiplyScalar(-3.2 * mass);
        const maxTorque = SAS_MAX_TORQUE * mass;
        if (_torque.length() > maxTorque) {
          _torque.setLength(maxTorque);
        }
        if (angSpeed > SAS_VISUAL_ANGULAR) {
          sasActiveBurn = true;
          throttle = Math.max(
            throttle,
            Math.min(1, angSpeed),
          );
        }
      }

      _rHat.copy(_pos).divideScalar(dist);
      _angMom.crossVectors(_pos, _vel);
      if (_angMom.lengthSq() < 1e-4) {
        _angMom.copy(_defaultOrbitNormal);
      } else {
        _angMom.normalize();
      }

      _tangent.crossVectors(_angMom, _rHat).normalize();
      const circularSpeed = Math.sqrt(activeMuWorld / dist);
      _vCirc.copy(_tangent).multiplyScalar(circularSpeed);

      _velErr.copy(_vCirc).sub(_vel);
      const errMag = _velErr.length();
      if (errMag > SAS_VELOCITY_EPS) {
        const maxForce = SAS_MAX_FORCE * mass;
        const correction = Math.min(
          2.6 * mass,
          maxForce / errMag,
        );
        _force.addScaledVector(_velErr, correction);
        if (errMag > SAS_VISUAL_VELOCITY) {
          sasActiveBurn = true;
          throttle = Math.max(
            throttle,
            Math.min(1, errMag * 0.8),
          );
        }
      }

      if (angSpeed < 0.12 && errMag < 0.25) {
        _localDir.set(0, 0, -1).applyQuaternion(_quat);
        _velErr.crossVectors(_localDir, _tangent);
        _torque.addScaledVector(_velErr, 1.4 * mass);
      }
    }

    if (_force.lengthSq() > 0) {
      body.addForce(_force, true);
    }
    if (_torque.lengthSq() > 0) {
      body.addTorque(_torque, true);
    }

    thrustVisualRef.current = throttle;
    sasFiringVisualRef.current = sasActiveBurn;
  });

  useFrame((state, rawDelta) => {
    const body = probeBodyRef.current;
    if (!body) {
      return;
    }

    const translation = body.translation();
    const linear = body.linvel();
    _pos.set(translation.x, translation.y, translation.z);
    _vel.set(linear.x, linear.y, linear.z);
    const speedScene = _vel.length();

    const dt = Math.min(rawDelta, 0.05);
    const isPiloting =
      useSimStore.getState().cameraMode === "PILOT_PROBE";

    if (!isPiloting) {
      thrustVisualRef.current = 0;
      sasFiringVisualRef.current = false;
      if (chaseInitializedRef.current) {
        camera.up.set(0, 1, 0);
        if (
          camera.isPerspectiveCamera &&
          Math.abs(camera.fov - 45) > 0.05
        ) {
          camera.fov = 45;
          camera.updateProjectionMatrix();
        }
        neptuneAudio.setThrustLevel(0);
        chaseInitializedRef.current = false;
      }
    } else {
      const rotation = body.rotation();
      _quat.set(rotation.x, rotation.y, rotation.z, rotation.w);

      _invProbeQuat.copy(_quat).invert();
      _localVel.copy(_vel).applyQuaternion(_invProbeQuat);

      const keys = keysRef.current;
      const fwdInput =
        (keys.has("KeyW") ? 1 : 0) -
        (keys.has("KeyS") ? 1 : 0);
      const strafeInput =
        (keys.has("KeyD") ? 1 : 0) -
        (keys.has("KeyA") ? 1 : 0);

      _lagOffset.set(
        -strafeInput * 0.35 -
          MathUtils.clamp(_localVel.x * 0.06, -0.45, 0.45),
        0.92 - MathUtils.clamp(_localVel.y * 0.05, -0.35, 0.35),
        3.55 + fwdInput * 0.42,
      );
      _lagOffset.applyQuaternion(_quat);
      _chaseTargetPos.copy(_pos).add(_lagOffset);

      _chaseLookPoint
        .set(0, 0.22, -4.5)
        .applyQuaternion(_quat)
        .add(_pos);
      _desiredUp.set(0, 1, 0).applyQuaternion(_quat).normalize();

      if (!chaseInitializedRef.current) {
        camera.position.copy(_chaseTargetPos);
        _smoothedLookPoint.copy(_chaseLookPoint);
        _smoothedUp.copy(_desiredUp);
        chaseInitializedRef.current = true;
      } else {
        camera.position.lerp(
          _chaseTargetPos,
          1 - Math.exp(-7.5 * dt),
        );
        _smoothedLookPoint.lerp(
          _chaseLookPoint,
          1 - Math.exp(-10.5 * dt),
        );
        _smoothedUp
          .lerp(_desiredUp, 1 - Math.exp(-5.5 * dt))
          .normalize();
      }

      camera.up.copy(_smoothedUp);
      camera.lookAt(_smoothedLookPoint);

      if (camera.isPerspectiveCamera) {
        const targetFov = 45 + fwdInput * 3.5;
        if (Math.abs(camera.fov - targetFov) > 0.02) {
          camera.fov = MathUtils.lerp(
            camera.fov,
            targetFov,
            1 - Math.exp(-6 * dt),
          );
          camera.updateProjectionMatrix();
        }
      }

      camera.updateMatrixWorld();
      camera.getWorldDirection(_camForward);

      if (speedScene > 0.02) {
        _velDir.copy(_vel).divideScalar(speedScene);
        _retroDir.copy(_velDir).negate();
        projectDirectionToMarker(
          _pos,
          _velDir,
          camera,
          _camForward,
          probeNavState.prograde,
        );
        projectDirectionToMarker(
          _pos,
          _retroDir,
          camera,
          _camForward,
          probeNavState.retrograde,
        );
      } else {
        probeNavState.prograde.onScreen = false;
        probeNavState.retrograde.onScreen = false;
      }

      neptuneAudio.setThrustLevel(thrustVisualRef.current);
    }

    const activeTimeScale = physicsTimeScaleRef.current;
    const speedToKms = KM_PER_UNIT / activeTimeScale;
    const dist = _pos.length();
    const altitudeKm = Math.max(
      0,
      (dist - getNeptuneSurfaceRadius(_pos)) * KM_PER_UNIT,
    );
    const circularSpeedScene =
      dist > 0.1
        ? Math.sqrt(getProbeMuWorld(activeTimeScale) / dist)
        : 0;
    const radialSpeedScene =
      dist > 0.1 ? _vel.dot(_pos) / dist : 0;
    const speedKms = speedScene * speedToKms;
    const circularSpeedKms = circularSpeedScene * speedToKms;
    const radialSpeedKms = radialSpeedScene * speedToKms;

    let magneticFluxNorm = 0;
    const neptuneGroup = neptuneGroupRef.current;
    if (neptuneGroup) {
      neptuneGroup.updateWorldMatrix(true, false);
      magneticFluxNorm = computeMagneticFluxAtProbe(
        _pos,
        neptuneGroup,
        NEPTUNE_EQ_RADIUS,
      );
    }

    const magneticFlux =
      magneticFluxNorm * MAGNETIC_EQUATORIAL_FIELD_NT;

    probeNavState.speedKms = speedKms;
    probeNavState.circularSpeedKms = circularSpeedKms;
    probeNavState.radialSpeedKms = radialSpeedKms;
    probeNavState.altitudeKm = altitudeKm;
    probeNavState.magneticFlux = magneticFlux;
    probeNavState.stabilizerFiring =
      sasFiringVisualRef.current;
    probeNavState.manualThrustLevel = thrustVisualRef.current;

    const now = state.clock.elapsedTime;
    if (now - lastTelemetryFlushRef.current >= 0.15) {
      lastTelemetryFlushRef.current = now;
      updateProbeTelemetry({
        altitudeKm: Math.round(altitudeKm),
        speedKms: Number(speedKms.toFixed(2)),
        thrusting: thrustVisualRef.current > 0.05,
        magneticFlux: Number(magneticFlux.toFixed(3)),
      });
    }
  });

  return (
    <RigidBody
      ref={probeBodyRef}
      position={probeStart.position}
      quaternion={probeStart.quaternion}
      linearVelocity={probeStart.velocity}
      linearDamping={0.0}
      angularDamping={0.35}
      canSleep={false}
      ccd
      colliders={false}
      restitution={0.4}
      friction={0.15}
      userData={{ type: "recon_probe" }}
    >
      <BallCollider args={[0.38]} />
      <ReconProbeModel
        thrustLevelRef={thrustVisualRef}
        sasFiringRef={sasFiringVisualRef}
      />
    </RigidBody>
  );
}
