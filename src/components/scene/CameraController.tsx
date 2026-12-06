"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  Matrix4,
  MathUtils,
  Quaternion,
  Vector3,
  type PerspectiveCamera,
} from "three";
import {
  getVoyagerMilestoneAtProgress,
  getVoyagerMilestoneById,
  getVoyagerNextMilestone,
  getVoyagerPosition,
  getVoyagerTargetPosition,
} from "@/data/voyager1989Mission";
import {
  getMoonById,
  getMoonVisualRadiusWorld,
} from "@/data/neptuneMoonsCatalog";
import {
  NEPTUNE_RADIUS_WORLD,
  TRITON_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { liveSunDirection } from "@/math/neptuneSeasons";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const UP = new Vector3(0, 1, 0);
const DEFAULT_FOV = 45;
const DEFAULT_CAMERA_POSITION = new Vector3(0, 20, 61);
const DEFAULT_CAMERA_TARGET = new Vector3(0, 0, 0);
const NEPTUNE_MIN_DISTANCE = NEPTUNE_RADIUS_WORLD * 1.35;
const NEPTUNE_MAX_DISTANCE = 1200;
const MINOR_MOON_MAX_DISTANCE = 1500;
const TRITON_FOCUS_DISTANCE = TRITON_RADIUS_WORLD * 3.8;

const _targetPos = new Vector3();
const _prevTargetPos = new Vector3();
const _deltaPos = new Vector3();
const _desiredCamPos = new Vector3();
const _offsetDir = new Vector3();
const _sunDir = new Vector3();
const _sideDir = new Vector3();
const _presetPosition = new Vector3();
const _presetTarget = new Vector3();

function getMoonFocusDistance(moonId: string): number {
  const moon = getMoonById(moonId);
  if (!moon) {
    return 4;
  }
  return Math.max(2.4, getMoonVisualRadiusWorld(moon) * 15);
}

export function CameraController() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const cameraMode = useSimStore((state) => state.cameraMode);
  const voyagerOpticalView = useSimStore(
    (state) => state.voyagerOpticalView,
  );
  const voyagerLensMode = useSimStore(
    (state) => state.voyagerLensMode,
  );
  const activeMilestoneId = useSimStore(
    (state) => state.activeMilestoneId,
  );
  const selectedMoonId = useSimStore(
    (state) => state.selectedMoonId,
  );
  const starLookTargetDir = useSimStore(
    (state) => state.starLookTargetDir,
  );
  const cameraPresetRequest = useSimStore(
    (state) => state.cameraPresetRequest,
  );
  const camera = useThree(
    (state) => state.camera,
  ) as PerspectiveCamera;
  const canvas = useThree((state) => state.gl.domElement);
  const {
    tritonPosition,
    tritonGroupRef,
    voyagerInstrumentRef,
    moonPositions,
  } = useSceneSystem();
  const lastMilestoneRef = useRef(activeMilestoneId);
  const lastLensRef = useRef(voyagerLensMode);
  const fovOverrideRef = useRef<number | null>(
    getVoyagerMilestoneById(activeMilestoneId)?.defaultFov ?? null,
  );
  const prevTrackedIdRef = useRef<string | null>(null);
  const hasPrevPosRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const hasPannedRef = useRef(false);
  const focusDistanceRef = useRef(TRITON_FOCUS_DISTANCE);
  const focusMinDistanceRef = useRef(
    NEPTUNE_MIN_DISTANCE,
  );
  const focusMaxDistanceRef = useRef(
    NEPTUNE_MAX_DISTANCE,
  );
  const presetActiveRef = useRef(false);
  const [starLookActive, setStarLookActive] = useState(false);

  const scratch = useMemo(
    () => ({
      desired: new Vector3(),
      lookTarget: new Vector3(),
      relative: new Vector3(),
      side: new Vector3(),
      voyagerShip: new Vector3(),
      voyagerInstrument: new Vector3(),
      voyagerTargetCurrent: new Vector3(),
      voyagerTargetNext: new Vector3(),
      voyagerPreviousShip: new Vector3(),
      voyagerPreviousValid: false,
      starLookDir: new Vector3(),
      starLookPoint: new Vector3(),
      starLookMatrix: new Matrix4(),
      starLookQuaternion: new Quaternion(),
    }),
    [],
  );

  useEffect(() => {
    if (
      !starLookTargetDir ||
      (cameraMode !== "ORBIT" && cameraMode !== "TRITON")
    ) {
      return;
    }
    scratch.starLookDir
      .set(
        starLookTargetDir[0],
        starLookTargetDir[1],
        starLookTargetDir[2],
      )
      .normalize();
    setStarLookActive(true);
  }, [cameraMode, scratch, starLookTargetDir]);

  useEffect(() => {
    if (!cameraPresetRequest) {
      presetActiveRef.current = false;
      return;
    }
    _presetPosition.fromArray(
      cameraPresetRequest.position,
    );
    _presetTarget.fromArray(cameraPresetRequest.target);
    presetActiveRef.current = true;
    isTransitioningRef.current = false;
    hasPrevPosRef.current = false;
    hasPannedRef.current = false;
    prevTrackedIdRef.current = null;
    setStarLookActive(false);
    useSimStore.getState().clearStarLookTarget();
  }, [cameraPresetRequest]);

  useEffect(() => {
    if (!starLookActive) {
      return;
    }
    const cancel = () => {
      setStarLookActive(false);
      useSimStore.getState().clearStarLookTarget();
    };
    canvas.addEventListener("pointerdown", cancel);
    return () => canvas.removeEventListener("pointerdown", cancel);
  }, [canvas, starLookActive]);

  useEffect(() => {
    if (
      cameraMode !== "ORBIT" &&
      cameraMode !== "TRITON" &&
      starLookActive
    ) {
      setStarLookActive(false);
      useSimStore.getState().clearStarLookTarget();
    }
  }, [cameraMode, starLookActive]);

  useEffect(() => {
    if (
      (cameraMode === "ORBIT" ||
        cameraMode === "TRITON") &&
      selectedMoonId &&
      starLookActive
    ) {
      setStarLookActive(false);
      useSimStore.getState().clearStarLookTarget();
    }
  }, [cameraMode, selectedMoonId, starLookActive]);

  useEffect(() => {
    hasPrevPosRef.current = false;
    prevTrackedIdRef.current = null;
    isTransitioningRef.current = false;
    hasPannedRef.current = false;
    scratch.voyagerPreviousValid = false;

    if (cameraMode === "ORBIT" || cameraMode === "TRITON") {
      const selected =
        cameraMode === "TRITON"
          ? "triton"
          : useSimStore.getState().selectedMoonId;
      if (!selected) {
        isTransitioningRef.current = true;
      }
      return;
    }

    if (cameraMode === "VOYAGER_1989") {
      if (!voyagerOpticalView) {
        getVoyagerPosition(
          useSimStore.getState().voyagerProgress,
          scratch.voyagerShip,
        );
        scratch.relative.copy(scratch.voyagerShip).normalize();
        scratch.side.crossVectors(UP, scratch.relative).normalize();
        scratch.desired
          .copy(scratch.voyagerShip)
          .addScaledVector(scratch.relative, 14)
          .addScaledVector(UP, 7)
          .addScaledVector(scratch.side, 9);
        camera.position.copy(scratch.desired);
        scratch.voyagerPreviousShip.copy(scratch.voyagerShip);
        scratch.voyagerPreviousValid = true;
        if (controlsRef.current) {
          controlsRef.current.target.copy(scratch.voyagerShip);
          controlsRef.current.minDistance = 3.5;
          controlsRef.current.maxDistance = NEPTUNE_MAX_DISTANCE;
          controlsRef.current.update();
        }
      }
    }
  }, [camera, cameraMode, scratch, voyagerOpticalView]);

  useEffect(() => {
    if (
      (cameraMode !== "VOYAGER_1989" || !voyagerOpticalView) &&
      Math.abs(camera.fov - DEFAULT_FOV) > 0.001
    ) {
      camera.fov = DEFAULT_FOV;
      camera.updateProjectionMatrix();
    }
  }, [camera, cameraMode, voyagerOpticalView]);

  const handleControlsStart = () => {
    if (presetActiveRef.current) {
      presetActiveRef.current = false;
      useSimStore.getState().clearCameraPresetRequest();
    }
    const wasTransitioning = isTransitioningRef.current;
    isTransitioningRef.current = false;
    if (!wasTransitioning) {
      return;
    }
    hasPannedRef.current = false;
    const controls = controlsRef.current;
    const trackedId = prevTrackedIdRef.current;
    if (!controls || !trackedId) {
      return;
    }
    if (trackedId === "triton") {
      if (tritonGroupRef.current) {
        tritonGroupRef.current.getWorldPosition(_targetPos);
      } else {
        _targetPos.copy(tritonPosition.current);
      }
    } else {
      const live = moonPositions.current.get(trackedId);
      if (!live) {
        return;
      }
      _targetPos.copy(live);
    }
    controls.target.copy(_targetPos);
  };

  useFrame((state, delta) => {
    if (cameraMode === "ORBIT" || cameraMode === "TRITON") {
      if (starLookActive) {
        hasPrevPosRef.current = false;
        isTransitioningRef.current = false;
        scratch.starLookPoint
          .copy(camera.position)
          .add(scratch.starLookDir);
        scratch.starLookMatrix.lookAt(
          camera.position,
          scratch.starLookPoint,
          UP,
        );
        scratch.starLookQuaternion.setFromRotationMatrix(
          scratch.starLookMatrix,
        );
        camera.quaternion.slerp(
          scratch.starLookQuaternion,
          1 - Math.exp(-delta * 5.5),
        );
        if (
          useSimStore.getState().starLookTargetDir !== null &&
          camera.quaternion.angleTo(scratch.starLookQuaternion) <
            0.004
        ) {
          useSimStore.getState().clearStarLookTarget();
        }
        return;
      }

      if (presetActiveRef.current) {
        const presetControls = controlsRef.current;
        if (!presetControls) {
          return;
        }
        presetControls.minDistance = 0.05;
        presetControls.maxDistance =
          MINOR_MOON_MAX_DISTANCE;
        const presetDamping = 1 - Math.exp(-delta * 3.5);
        camera.position.lerp(
          _presetPosition,
          presetDamping,
        );
        presetControls.target.lerp(
          _presetTarget,
          presetDamping,
        );
        presetControls.update();
        if (
          camera.position.distanceToSquared(_presetPosition) <
            0.0009 &&
          presetControls.target.distanceToSquared(
            _presetTarget,
          ) < 0.0001
        ) {
          camera.position.copy(_presetPosition);
          presetControls.target.copy(_presetTarget);
          presetControls.update();
          presetActiveRef.current = false;
          isTransitioningRef.current = false;
          hasPannedRef.current = false;
        }
        return;
      }

      const controls = controlsRef.current;
      const trackedId =
        cameraMode === "TRITON"
          ? "triton"
          : selectedMoonId;
      let target: Vector3 | null = null;

      if (trackedId === "triton") {
        if (tritonGroupRef.current) {
          tritonGroupRef.current.getWorldPosition(_targetPos);
        } else {
          _targetPos.copy(tritonPosition.current);
        }
        target = _targetPos;
      } else if (trackedId) {
        const live = moonPositions.current.get(trackedId);
        if (live) {
          target = _targetPos.copy(live);
        }
      }

      if (target) {
        if (!controls) {
          return;
        }

        if (!trackedId) {
          return;
        }

        if (prevTrackedIdRef.current !== trackedId) {
          prevTrackedIdRef.current = trackedId;
          hasPrevPosRef.current = false;
          hasPannedRef.current = false;
          isTransitioningRef.current = true;
          if (trackedId === "triton") {
            focusDistanceRef.current = TRITON_FOCUS_DISTANCE;
            focusMinDistanceRef.current =
              TRITON_RADIUS_WORLD * 1.45;
            focusMaxDistanceRef.current = 1200;
          } else {
            const moon = getMoonById(trackedId);
            focusDistanceRef.current =
              getMoonFocusDistance(trackedId);
            focusMinDistanceRef.current = moon
              ? Math.max(
                  getMoonVisualRadiusWorld(moon) * 2.2,
                  0.35,
                )
              : 0.35;
            focusMaxDistanceRef.current =
              MINOR_MOON_MAX_DISTANCE;
          }
          _prevTargetPos.copy(target);
        }

        controls.minDistance = focusMinDistanceRef.current;
        controls.maxDistance = focusMaxDistanceRef.current;

        if (hasPrevPosRef.current) {
          _deltaPos.copy(target).sub(_prevTargetPos);
          camera.position.add(_deltaPos);
          controls.target.add(_deltaPos);
        }

        if (isTransitioningRef.current) {
          _sunDir.copy(liveSunDirection);
          _sideDir.crossVectors(UP, _sunDir).normalize();
          _offsetDir
            .copy(_sunDir)
            .multiplyScalar(0.86)
            .addScaledVector(_sideDir, 0.24)
            .addScaledVector(
              UP,
              trackedId === "triton" ? -0.34 : 0.28,
            )
            .normalize();
          _desiredCamPos
            .copy(target)
            .addScaledVector(
              _offsetDir,
              focusDistanceRef.current,
            );
          controls.target.lerp(
            target,
            1 - Math.exp(-delta * 7),
          );
          camera.position.lerp(
            _desiredCamPos,
            1 - Math.exp(-delta * 4.5),
          );
          controls.update();
          if (
            camera.position.distanceToSquared(_desiredCamPos) <
            0.0025
          ) {
            isTransitioningRef.current = false;
            controls.target.copy(target);
          }
        } else {
          if (!hasPannedRef.current) {
            if (
              controls.target.distanceToSquared(target) > 1e-8
            ) {
              hasPannedRef.current = true;
            } else {
              controls.target.lerp(
                target,
                Math.min(1, delta * 18),
              );
            }
          }
          controls.update();
        }

        _prevTargetPos.copy(target);
        hasPrevPosRef.current = true;
        return;
      }

      if (prevTrackedIdRef.current !== null) {
        prevTrackedIdRef.current = null;
        hasPrevPosRef.current = false;
        hasPannedRef.current = false;
        isTransitioningRef.current = true;
      }

      if (controls) {
        if (isTransitioningRef.current) {
          controls.minDistance = 0.05;
          controls.maxDistance = MINOR_MOON_MAX_DISTANCE;
          const blend = 1 - Math.exp(-delta * 4);
          camera.position.lerp(DEFAULT_CAMERA_POSITION, blend);
          controls.target.lerp(DEFAULT_CAMERA_TARGET, blend);
          controls.update();
          if (
            camera.position.distanceToSquared(
              DEFAULT_CAMERA_POSITION,
            ) < 0.0025 &&
            controls.target.lengthSq() < 0.0004
          ) {
            isTransitioningRef.current = false;
            controls.minDistance = NEPTUNE_MIN_DISTANCE;
            controls.maxDistance = NEPTUNE_MAX_DISTANCE;
          }
        } else {
          controls.minDistance = NEPTUNE_MIN_DISTANCE;
          controls.maxDistance = NEPTUNE_MAX_DISTANCE;
        }
      }
      return;
    }

    if (cameraMode === "PILOT_PROBE") {
      return;
    }

    const progress = useSimStore.getState().voyagerProgress;
    getVoyagerPosition(progress, scratch.voyagerShip);

    if (!voyagerOpticalView) {
      if (!scratch.voyagerPreviousValid) {
        scratch.voyagerPreviousShip.copy(scratch.voyagerShip);
        scratch.voyagerPreviousValid = true;
      } else {
        scratch.desired
          .copy(scratch.voyagerShip)
          .sub(scratch.voyagerPreviousShip);
        camera.position.add(scratch.desired);
        scratch.voyagerPreviousShip.copy(scratch.voyagerShip);
      }

      if (controlsRef.current) {
        controlsRef.current.minDistance = 3.5;
        controlsRef.current.maxDistance = NEPTUNE_MAX_DISTANCE;
        controlsRef.current.target.copy(scratch.voyagerShip);
        controlsRef.current.update();
      }
      return;
    }

    const instrumentMount = voyagerInstrumentRef.current;
    if (instrumentMount) {
      instrumentMount.updateWorldMatrix(true, false);
      instrumentMount.getWorldPosition(scratch.voyagerInstrument);
      camera.position.copy(scratch.voyagerInstrument);
    } else {
      camera.position.copy(scratch.voyagerShip);
    }

    const currentMilestone = getVoyagerMilestoneAtProgress(progress);
    const nextMilestone = getVoyagerNextMilestone(progress);
    const span = nextMilestone.t - currentMilestone.t;
    const blend =
      span > 0
        ? MathUtils.clamp(
            (progress - currentMilestone.t) / span,
            0,
            1,
          )
        : 0;

    getVoyagerTargetPosition(
      currentMilestone.targetKey,
      currentMilestone.targetOffset,
      state.clock.elapsedTime,
      tritonPosition.current,
      scratch.voyagerTargetCurrent,
    );
    getVoyagerTargetPosition(
      nextMilestone.targetKey,
      nextMilestone.targetOffset,
      state.clock.elapsedTime,
      tritonPosition.current,
      scratch.voyagerTargetNext,
    );
    scratch.lookTarget
      .copy(scratch.voyagerTargetCurrent)
      .lerp(scratch.voyagerTargetNext, blend);
    camera.lookAt(scratch.lookTarget);

    if (activeMilestoneId !== lastMilestoneRef.current) {
      fovOverrideRef.current =
        getVoyagerMilestoneById(activeMilestoneId)?.defaultFov ??
        null;
      lastMilestoneRef.current = activeMilestoneId;
    }
    if (voyagerLensMode !== lastLensRef.current) {
      fovOverrideRef.current = null;
      lastLensRef.current = voyagerLensMode;
    }

    const lensFov = voyagerLensMode === "WAC" ? 32 : 10;
    const targetFov = fovOverrideRef.current ?? lensFov;
    const fovDelta = targetFov - camera.fov;
    if (Math.abs(fovDelta) > 0.01) {
      camera.fov += fovDelta * (1 - Math.exp(-delta * 8));
      if (Math.abs(targetFov - camera.fov) <= 0.01) {
        camera.fov = targetFov;
      }
      camera.updateProjectionMatrix();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={
        !starLookActive &&
        (cameraMode === "ORBIT" ||
          cameraMode === "TRITON" ||
          (cameraMode === "VOYAGER_1989" &&
            !voyagerOpticalView))
      }
      enableDamping
      dampingFactor={0.055}
      minDistance={0.05}
      maxDistance={MINOR_MOON_MAX_DISTANCE}
      enablePan={cameraMode !== "VOYAGER_1989"}
      rotateSpeed={0.42}
      zoomSpeed={0.72}
      panSpeed={0.35}
      onStart={handleControlsStart}
    />
  );
}
