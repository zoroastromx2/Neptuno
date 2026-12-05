"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BallCollider,
  RigidBody,
  type RapierRigidBody,
} from "@react-three/rapier";
import { Quaternion, Vector3 } from "three";
import {
  NEPTUNE_POLAR_RADIUS_WORLD,
  TRITON_RADIUS_WORLD,
  getTritonOrbitPosition,
} from "@/math/neptuneConstants";
import { getVoyagerTritonPosition } from "@/data/voyager1989Mission";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "../scene/SceneContext";

export function PlanetaryColliders() {
  const tritonBodyRef = useRef<RapierRigidBody>(null);
  const { tritonPosition } = useSceneSystem();
  const timeScale = useSimStore((state) => state.timeScale);
  const initialTritonPosition = useMemo(
    () => getTritonOrbitPosition(0),
    [],
  );
  const scratchPosition = useMemo(() => new Vector3(), []);
  const scratchRotation = useMemo(() => new Quaternion(), []);

  useFrame((state) => {
    if (!tritonBodyRef.current) {
      return;
    }
    const appState = useSimStore.getState();
    if (appState.cameraMode === "VOYAGER_1989") {
      getVoyagerTritonPosition(
        appState.voyagerProgress,
        scratchPosition,
      );
    } else {
      const simulatedTime = state.clock.elapsedTime * timeScale;
      getTritonOrbitPosition(simulatedTime, scratchPosition);
    }
    tritonPosition.current.copy(scratchPosition);
    tritonBodyRef.current.setNextKinematicTranslation(scratchPosition);
    tritonBodyRef.current.setNextKinematicRotation(scratchRotation);
  });

  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <BallCollider args={[NEPTUNE_POLAR_RADIUS_WORLD * 0.998]} />
      </RigidBody>
      <RigidBody
        ref={tritonBodyRef}
        type="kinematicPosition"
        colliders={false}
        position={initialTritonPosition.toArray()}
      >
        <BallCollider args={[TRITON_RADIUS_WORLD]} />
      </RigidBody>
    </>
  );
}
