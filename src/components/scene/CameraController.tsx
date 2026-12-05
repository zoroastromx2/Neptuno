"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Quaternion, Vector3 } from "three";
import {
  ADAMS_RING_RADIUS_WORLD,
  NEPTUNE_GROUP_QUATERNION,
  SUN_DIRECTION,
} from "@/math/neptuneConstants";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const UP = new Vector3(0, 1, 0);
const ARC_TARGET = new Vector3(
  Math.cos(2.7) * ADAMS_RING_RADIUS_WORLD,
  0,
  Math.sin(2.7) * ADAMS_RING_RADIUS_WORLD,
).applyQuaternion(NEPTUNE_GROUP_QUATERNION);

export function CameraController() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const cameraMode = useSimStore((state) => state.cameraMode);
  const camera = useThree((state) => state.camera);
  const clock = useThree((state) => state.clock);
  const { tritonPosition, probeBodyRef } = useSceneSystem();
  const modeStartRef = useRef(clock.elapsedTime);
  const previousModeRef = useRef(cameraMode);

  const scratch = useMemo(
    () => ({
      desired: new Vector3(),
      lookTarget: new Vector3(),
      relative: new Vector3(),
      side: new Vector3(),
      probeTranslation: new Vector3(),
      probeQuaternion: new Quaternion(),
    }),
    [],
  );

  useEffect(() => {
    if (previousModeRef.current !== cameraMode) {
      modeStartRef.current = clock.elapsedTime;
      previousModeRef.current = cameraMode;
    }
    if (cameraMode === "ORBIT") {
      camera.position.set(0, 20, 61);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.enabled = true;
        controlsRef.current.update();
      }
    } else if (controlsRef.current) {
      controlsRef.current.enabled = false;
    }
  }, [camera, cameraMode, clock]);

  useFrame((state, delta) => {
    const smoothedDelta = 1 - Math.exp(-delta * 4.2);

    if (cameraMode === "ORBIT") {
      return;
    }

    if (cameraMode === "TRITON") {
      const target = tritonPosition.current;
      scratch.relative.copy(target).normalize();
      scratch.side.crossVectors(UP, scratch.relative).normalize();
      const orbitPhase = (state.clock.elapsedTime - modeStartRef.current) * 0.05;
      scratch.desired
        .copy(target)
        .addScaledVector(scratch.relative, 1.95)
        .addScaledVector(scratch.side, Math.sin(orbitPhase) * 1.05 + 0.6)
        .addScaledVector(
          UP,
          -2.2 + Math.cos(orbitPhase * 0.73) * 0.3,
        );
      camera.position.lerp(scratch.desired, smoothedDelta);
      scratch.lookTarget.copy(target);
      camera.lookAt(scratch.lookTarget);
    } else if (cameraMode === "PILOT_PROBE") {
      const body = probeBodyRef.current;
      if (body) {
        const position = body.translation();
        const rotation = body.rotation();
        scratch.probeTranslation.set(position.x, position.y, position.z);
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
        camera.position.lerp(scratch.desired, 1 - Math.exp(-delta * 22));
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
    } else if (cameraMode === "VOYAGER_1989") {
      const flightTime = state.clock.elapsedTime - modeStartRef.current;
      const arcProgress = ((flightTime % 46) / 46) * Math.PI;
      scratch.side.crossVectors(UP, SUN_DIRECTION).normalize();
      scratch.desired
        .copy(ARC_TARGET)
        .addScaledVector(SUN_DIRECTION, -46 - Math.sin(arcProgress) * 11)
        .addScaledVector(
          scratch.side,
          Math.sin(arcProgress * 0.92) * 18,
        )
        .addScaledVector(
          UP,
          13 + Math.cos(arcProgress * 0.76) * 9,
        );
      camera.position.lerp(scratch.desired, smoothedDelta);
      scratch.lookTarget
        .copy(ARC_TARGET)
        .multiplyScalar(0.1)
        .addScaledVector(UP, 0.5);
      camera.lookAt(scratch.lookTarget);
    }

  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={cameraMode === "ORBIT"}
      enableDamping
      dampingFactor={0.055}
      minDistance={16}
      maxDistance={360}
      rotateSpeed={0.42}
      zoomSpeed={0.72}
      panSpeed={0.35}
    />
  );
}
