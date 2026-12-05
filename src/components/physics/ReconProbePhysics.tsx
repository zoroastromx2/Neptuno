"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BallCollider,
  RigidBody,
  useBeforePhysicsStep,
} from "@react-three/rapier";
import { MathUtils, Quaternion, Vector3 } from "three";
import {
  KM_PER_UNIT,
  MAGNETIC_EQUATORIAL_FIELD_NT,
  NEPTUNE_MU_WORLD,
  NEPTUNE_RADIUS_WORLD,
  SIM_ORBIT_BOOST,
  TRITON_MU_WORLD,
  computeMagneticFluxAtProbe,
  getProbeStartState,
} from "@/math/neptuneConstants";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "../scene/SceneContext";
import { ReconProbeModel } from "../scene/ReconProbeModel";

const MAIN_ACCELERATION = 0.56;
const LATERAL_ACCELERATION = 0.34;
const VERTICAL_ACCELERATION = 0.3;
const YAW_TORQUE = 0.028;
const PITCH_TORQUE = 0.022;
const ROLL_TORQUE = 0.024;
const STABILIZER_RADIAL_ACCELERATION = 1.45;
const STABILIZER_ANGULAR_DAMPING = 0.82;
const PROBE_AUDIO_MIN_RADIUS = NEPTUNE_RADIUS_WORLD * 1.03;
const PROBE_AUDIO_RADIUS_SPAN = NEPTUNE_RADIUS_WORLD * 1.8;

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

function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT")
  );
}

export function ReconProbePhysics() {
  const { probeBodyRef, tritonPosition, neptuneGroupRef } =
    useSceneSystem();
  const cameraMode = useSimStore((state) => state.cameraMode);
  const updateProbeTelemetry = useSimStore(
    (state) => state.updateProbeTelemetry,
  );
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;

  const probeStart = useMemo(() => getProbeStartState(), []);
  const keysRef = useRef<Set<string>>(new Set());
  const thrustLevelRef = useRef(0);
  const nextTelemetryUpdate = useRef(0);

  const scratch = useMemo(
    () => ({
      position: new Vector3(),
      probeWorld: new Vector3(),
      velocity: new Vector3(),
      force: new Vector3(),
      radial: new Vector3(),
      forward: new Vector3(),
      rotational: new Vector3(),
      yawAxis: new Vector3(),
      pitchAxis: new Vector3(),
      rollAxis: new Vector3(),
      tritonDelta: new Vector3(),
      quaternion: new Quaternion(),
      angularVelocity: { x: 0, y: 0, z: 0 },
    }),
    [],
  );

  useEffect(() => {
    keysRef.current.clear();
  }, [cameraMode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (cameraModeRef.current !== "PILOT_PROBE") {
        return;
      }
      if (isTextInput(event.target)) {
        return;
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
      neptuneAudio.setThrustLevel(0);
    };
  }, [probeBodyRef]);

  useBeforePhysicsStep(() => {
    const body = probeBodyRef.current;
    if (!body) {
      return;
    }
    body.resetForces(false);
    body.resetTorques(false);
    const position = body.translation();
    scratch.position.set(position.x, position.y, position.z);
    const mass = body.mass();

    const distanceSq = scratch.position.lengthSq();
    if (
      distanceSq <
      NEPTUNE_RADIUS_WORLD * NEPTUNE_RADIUS_WORLD * 0.9
    ) {
      scratch.force.set(0, 0, 0);
    } else {
      const distance = Math.sqrt(distanceSq);
      scratch.force
        .copy(scratch.position)
        .multiplyScalar(
          (-NEPTUNE_MU_WORLD * mass) / (distanceSq * distance),
        );
    }

    scratch.tritonDelta.copy(tritonPosition.current).sub(scratch.position);
    const tritonDistanceSq = scratch.tritonDelta.lengthSq();
    if (tritonDistanceSq > 1e-6) {
      scratch.tritonDelta
        .normalize()
        .multiplyScalar((TRITON_MU_WORLD * mass) / tritonDistanceSq);
      scratch.force.add(scratch.tritonDelta);
    }

    if (cameraModeRef.current === "PILOT_PROBE") {
      const keys = keysRef.current;
      const rotation = body.rotation();
      scratch.quaternion.set(
        rotation.x,
        rotation.y,
        rotation.z,
        rotation.w,
      );
      scratch.yawAxis
        .set(0, 1, 0)
        .applyQuaternion(scratch.quaternion)
        .normalize();
      scratch.pitchAxis
        .set(1, 0, 0)
        .applyQuaternion(scratch.quaternion)
        .normalize();
      scratch.rollAxis
        .set(0, 0, -1)
        .applyQuaternion(scratch.quaternion)
        .normalize();

      const mainForward = keys.has("KeyW");
      const mainReverse = keys.has("KeyS");
      const strafeLeft = keys.has("KeyA");
      const strafeRight = keys.has("KeyD");
      const rollLeft = keys.has("KeyQ");
      const rollRight = keys.has("KeyE");
      const verticalUp = keys.has("Space");
      const verticalDown =
        keys.has("ShiftLeft") || keys.has("ShiftRight");
      const pitchUp = keys.has("ArrowUp");
      const pitchDown = keys.has("ArrowDown");
      const stabilize = keys.has("KeyX");

      scratch.radial.copy(scratch.position).normalize();
      const forwardDirection = scratch.forward
        .set(0, 0, -1)
        .applyQuaternion(scratch.quaternion)
        .normalize();
      const rightDirection = scratch.pitchAxis;
      const upDirection = scratch.yawAxis;

      if (mainForward !== mainReverse) {
        scratch.force.addScaledVector(
          forwardDirection,
          (mainForward ? 1 : -1) * MAIN_ACCELERATION * mass,
        );
      }
      if (strafeLeft !== strafeRight) {
        scratch.force.addScaledVector(
          rightDirection,
          (strafeRight ? 1 : -1) * LATERAL_ACCELERATION * mass,
        );
      }
      if (verticalUp !== verticalDown) {
        scratch.force.addScaledVector(
          upDirection,
          (verticalUp ? 1 : -1) * VERTICAL_ACCELERATION * mass,
        );
      }

      if (stabilize) {
        const velocity = body.linvel();
        scratch.velocity.set(velocity.x, velocity.y, velocity.z);
        const radialSpeed = scratch.velocity.dot(scratch.radial);
        scratch.force.addScaledVector(
          scratch.radial,
          -radialSpeed * mass * STABILIZER_RADIAL_ACCELERATION,
        );
        const angularVelocity = body.angvel();
        scratch.angularVelocity.x =
          angularVelocity.x * STABILIZER_ANGULAR_DAMPING;
        scratch.angularVelocity.y =
          angularVelocity.y * STABILIZER_ANGULAR_DAMPING;
        scratch.angularVelocity.z =
          angularVelocity.z * STABILIZER_ANGULAR_DAMPING;
        body.setAngvel(scratch.angularVelocity, true);
      }

      scratch.rotational.set(0, 0, 0);
      if (strafeLeft !== strafeRight) {
        scratch.rotational.addScaledVector(
          upDirection,
          (strafeRight ? -1 : 1) * YAW_TORQUE,
        );
      }
      if (rollLeft !== rollRight) {
        scratch.rotational.addScaledVector(
          scratch.rollAxis,
          (rollLeft ? 1 : -1) * ROLL_TORQUE,
        );
      }
      if (pitchUp !== pitchDown) {
        scratch.rotational.addScaledVector(
          rightDirection,
          (pitchUp ? 1 : -1) * PITCH_TORQUE,
        );
      }
      body.addForce(scratch.force, true);
      body.addTorque(scratch.rotational, true);
    } else {
      body.addForce(scratch.force, true);
    }
  });

  useFrame((state) => {
    const body = probeBodyRef.current;
    if (!body) {
      return;
    }

    const position = body.translation();
    scratch.probeWorld.set(position.x, position.y, position.z);

    let magneticFluxNorm = 0;
    const neptuneGroup = neptuneGroupRef.current;
    if (
      neptuneGroup &&
      cameraModeRef.current !== "VOYAGER_1989"
    ) {
      neptuneGroup.updateWorldMatrix(true, false);
      const distanceFromCenter = scratch.probeWorld.length();
      const altitudeNorm = MathUtils.clamp(
        (distanceFromCenter - PROBE_AUDIO_MIN_RADIUS) /
          PROBE_AUDIO_RADIUS_SPAN,
        0,
        1,
      );
      magneticFluxNorm = computeMagneticFluxAtProbe(
        scratch.probeWorld,
        neptuneGroup,
        NEPTUNE_RADIUS_WORLD,
      );
      neptuneAudio.updateEnvironment(altitudeNorm, magneticFluxNorm);
    }

    const isPiloting = cameraModeRef.current === "PILOT_PROBE";
    const keys = keysRef.current;
    const thrusting =
      isPiloting &&
      (keys.has("KeyW") ||
        keys.has("KeyS") ||
        keys.has("KeyA") ||
        keys.has("KeyD") ||
        keys.has("KeyQ") ||
        keys.has("KeyE") ||
        keys.has("Space") ||
        keys.has("ShiftLeft") ||
        keys.has("ShiftRight") ||
        keys.has("ArrowUp") ||
        keys.has("ArrowDown"));
    thrustLevelRef.current = thrusting ? 1 : 0;
    neptuneAudio.setThrustLevel(thrusting ? 1 : 0);

    if (state.clock.elapsedTime < nextTelemetryUpdate.current) {
      return;
    }
    nextTelemetryUpdate.current = state.clock.elapsedTime + 0.1;

    const velocity = body.linvel();
    const altitudeKm = Math.max(
      0,
      (scratch.probeWorld.length() - NEPTUNE_RADIUS_WORLD) * KM_PER_UNIT,
    );
    const speedKms =
      (Math.hypot(velocity.x, velocity.y, velocity.z) * KM_PER_UNIT) /
      SIM_ORBIT_BOOST;
    const magneticFlux = magneticFluxNorm * MAGNETIC_EQUATORIAL_FIELD_NT;
    updateProbeTelemetry({
      altitudeKm,
      speedKms,
      thrusting,
      magneticFlux,
    });
  });

  return (
    <RigidBody
      ref={probeBodyRef}
      position={probeStart.position.toArray()}
      quaternion={probeStart.quaternion.toArray() as [
        number,
        number,
        number,
        number,
      ]}
      linearVelocity={probeStart.velocity.toArray()}
      linearDamping={0.08}
      angularDamping={0.6}
      canSleep={false}
      ccd
      colliders={false}
      restitution={0.24}
      friction={0.34}
      userData={{ type: "recon_probe" }}
    >
      <BallCollider args={[0.46]} />
      <ReconProbeModel thrustLevelRef={thrustLevelRef} />
    </RigidBody>
  );
}
