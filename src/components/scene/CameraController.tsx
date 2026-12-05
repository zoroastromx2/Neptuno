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
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const UP = new Vector3(0, 1, 0);
const DEFAULT_FOV = 45;
const DEFAULT_CAMERA_POSITION = new Vector3(0, 20, 61);
const DEFAULT_CAMERA_TARGET = new Vector3(0, 0, 0);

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
  const camera = useThree(
    (state) => state.camera,
  ) as PerspectiveCamera;
  const clock = useThree((state) => state.clock);
  const canvas = useThree((state) => state.gl.domElement);
  const {
    tritonPosition,
    probeBodyRef,
    voyagerInstrumentRef,
    moonPositions,
  } = useSceneSystem();
  const modeStartRef = useRef(clock.elapsedTime);
  const previousModeRef = useRef(cameraMode);
  const lastMilestoneRef = useRef(activeMilestoneId);
  const lastLensRef = useRef(voyagerLensMode);
  const fovOverrideRef = useRef<number | null>(
    getVoyagerMilestoneById(activeMilestoneId)?.defaultFov ?? null,
  );
  const moonFocusIdRef = useRef<string | null>(null);
  const moonFocusTransitionRef = useRef(0);
  const moonFocusHomeRef = useRef(false);
  const [starLookActive, setStarLookActive] = useState(false);

  const scratch = useMemo(
    () => ({
      desired: new Vector3(),
      lookTarget: new Vector3(),
      relative: new Vector3(),
      side: new Vector3(),
      probeTranslation: new Vector3(),
      probeQuaternion: new Quaternion(),
      voyagerShip: new Vector3(),
      voyagerInstrument: new Vector3(),
      voyagerTargetCurrent: new Vector3(),
      voyagerTargetNext: new Vector3(),
      voyagerPreviousShip: new Vector3(),
      voyagerPreviousValid: false,
      moonPrevious: new Vector3(),
      moonDelta: new Vector3(),
      moonOffset: new Vector3(),
      moonDesired: new Vector3(),
      starLookDir: new Vector3(),
      starLookPoint: new Vector3(),
      starLookMatrix: new Matrix4(),
      starLookQuaternion: new Quaternion(),
    }),
    [],
  );

  useEffect(() => {
    if (!starLookTargetDir || cameraMode !== "ORBIT") {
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
    if (cameraMode !== "ORBIT" && starLookActive) {
      setStarLookActive(false);
      useSimStore.getState().clearStarLookTarget();
    }
  }, [cameraMode, starLookActive]);

  useEffect(() => {
    if (previousModeRef.current !== cameraMode) {
      modeStartRef.current = clock.elapsedTime;
      previousModeRef.current = cameraMode;
      scratch.voyagerPreviousValid = false;
    }

    if (cameraMode === "ORBIT") {
      camera.position.set(0, 20, 61);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.enabled = true;
        controlsRef.current.update();
      }
    } else if (cameraMode === "VOYAGER_1989") {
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
          controlsRef.current.enabled = true;
          controlsRef.current.update();
        }
      } else if (controlsRef.current) {
        controlsRef.current.enabled = false;
      }
    } else if (controlsRef.current) {
      controlsRef.current.enabled = false;
    }
  }, [camera, cameraMode, clock, scratch, voyagerOpticalView]);

  useEffect(() => {
    if (cameraMode !== "ORBIT") {
      moonFocusIdRef.current = null;
      moonFocusTransitionRef.current = 0;
      moonFocusHomeRef.current = false;
    }
  }, [cameraMode]);

  useEffect(() => {
    if (
      (cameraMode !== "VOYAGER_1989" || !voyagerOpticalView) &&
      Math.abs(camera.fov - DEFAULT_FOV) > 0.001
    ) {
      camera.fov = DEFAULT_FOV;
      camera.updateProjectionMatrix();
    }
  }, [camera, cameraMode, voyagerOpticalView]);

  useFrame((state, delta) => {
    const smoothedDelta = 1 - Math.exp(-delta * 4.2);

    if (cameraMode === "ORBIT") {
      if (starLookActive) {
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

      const controls = controlsRef.current;

      if (selectedMoonId && selectedMoonId !== "triton") {
        const target = moonPositions.current.get(selectedMoonId);
        if (target) {
          if (moonFocusIdRef.current !== selectedMoonId) {
            moonFocusIdRef.current = selectedMoonId;
            moonFocusTransitionRef.current = 1;
            moonFocusHomeRef.current = false;
            scratch.moonPrevious.copy(target);
            if (controls) {
              scratch.moonOffset
                .copy(camera.position)
                .sub(controls.target);
            } else {
              scratch.moonOffset.copy(camera.position).sub(target);
            }
            if (scratch.moonOffset.lengthSq() < 0.0004) {
              scratch.moonOffset.set(0.72, 0.56, 1);
            }
            scratch.moonOffset
              .normalize()
              .multiplyScalar(getMoonFocusDistance(selectedMoonId));
          }

          scratch.moonDelta.copy(target).sub(scratch.moonPrevious);
          camera.position.add(scratch.moonDelta);

          if (moonFocusTransitionRef.current > 0) {
            scratch.moonDesired.copy(target).add(scratch.moonOffset);
            camera.position.lerp(
              scratch.moonDesired,
              1 - Math.exp(-delta * 4.5),
            );
            moonFocusTransitionRef.current = Math.max(
              0,
              moonFocusTransitionRef.current - delta,
            );
          }

          if (controls) {
            controls.target.lerp(
              target,
              moonFocusTransitionRef.current > 0
                ? 1 - Math.exp(-delta * 7)
                : 1,
            );
            controls.update();
          }
          scratch.moonPrevious.copy(target);
          return;
        }
      }

      if (moonFocusIdRef.current !== null) {
        moonFocusIdRef.current = null;
        moonFocusHomeRef.current = true;
      }

      if (moonFocusHomeRef.current) {
        const blend = 1 - Math.exp(-delta * 4);
        camera.position.lerp(DEFAULT_CAMERA_POSITION, blend);
        if (controls) {
          controls.target.lerp(DEFAULT_CAMERA_TARGET, blend);
          controls.update();
          if (
            camera.position.distanceToSquared(DEFAULT_CAMERA_POSITION) <
              0.0025 &&
            controls.target.lengthSq() < 0.0004
          ) {
            moonFocusHomeRef.current = false;
          }
        }
        return;
      }
      return;
    }

    if (cameraMode === "TRITON") {
      const target = tritonPosition.current;
      scratch.relative.copy(target).normalize();
      scratch.side.crossVectors(UP, scratch.relative).normalize();
      const orbitPhase =
        (state.clock.elapsedTime - modeStartRef.current) * 0.05;
      scratch.desired
        .copy(target)
        .addScaledVector(scratch.relative, 1.95)
        .addScaledVector(
          scratch.side,
          Math.sin(orbitPhase) * 1.05 + 0.6,
        )
        .addScaledVector(
          UP,
          -2.2 + Math.cos(orbitPhase * 0.73) * 0.3,
        );
      camera.position.lerp(scratch.desired, smoothedDelta);
      scratch.lookTarget.copy(target);
      camera.lookAt(scratch.lookTarget);
      return;
    }

    if (cameraMode === "PILOT_PROBE") {
      const body = probeBodyRef.current;
      if (body) {
        const position = body.translation();
        const rotation = body.rotation();
        scratch.probeTranslation.set(
          position.x,
          position.y,
          position.z,
        );
        scratch.probeQuaternion.set(
          rotation.x,
          rotation.y,
          rotation.z,
          rotation.w,
        );
        scratch.desired
          .set(0, 1.35, 7.25)
          .applyQuaternion(scratch.probeQuaternion)
          .add(scratch.probeTranslation);
        camera.position.lerp(
          scratch.desired,
          1 - Math.exp(-delta * 22),
        );
        camera.quaternion.slerp(
          scratch.probeQuaternion,
          1 - Math.exp(-delta * 20),
        );
      } else {
        camera.position.lerp(
          scratch.desired.set(0, 20, 61),
          smoothedDelta,
        );
        camera.lookAt(0, 0, 0);
      }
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
          (cameraMode === "VOYAGER_1989" &&
            !voyagerOpticalView))
      }
      enableDamping
      dampingFactor={0.055}
      minDistance={
        cameraMode === "VOYAGER_1989"
          ? 3.5
          : selectedMoonId && cameraMode === "ORBIT"
            ? 0.4
            : 16
      }
      maxDistance={1200}
      enablePan={cameraMode !== "VOYAGER_1989"}
      rotateSpeed={0.42}
      zoomSpeed={0.72}
      panSpeed={0.35}
    />
  );
}
