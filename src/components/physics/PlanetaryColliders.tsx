"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BallCollider,
  ConvexHullCollider,
  RigidBody,
  type RapierRigidBody,
} from "@react-three/rapier";
import { Quaternion, Vector3 } from "three";
import {
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  TRITON_RADIUS_WORLD,
  computeTritonPosition3D,
} from "@/math/neptuneConstants";
import { simClock } from "@/math/simClock";
import { useSceneSystem } from "../scene/SceneContext";

const NEPTUNE_COLLIDER_LONGITUDE_STEPS = 48;
const NEPTUNE_COLLIDER_LATITUDE_STEPS = 24;
const NEPTUNE_COLLIDER_VERTICES = (() => {
  const vertices: number[] = [];
  const point = new Vector3();
  for (
    let latitudeIndex = 0;
    latitudeIndex <= NEPTUNE_COLLIDER_LATITUDE_STEPS;
    latitudeIndex += 1
  ) {
    const phi =
      (latitudeIndex / NEPTUNE_COLLIDER_LATITUDE_STEPS) * Math.PI;
    const y = Math.cos(phi) * NEPTUNE_POLAR_RADIUS_WORLD;
    const ringRadius = Math.sin(phi) * NEPTUNE_RADIUS_WORLD;
    if (
      latitudeIndex === 0 ||
      latitudeIndex === NEPTUNE_COLLIDER_LATITUDE_STEPS
    ) {
      point.set(0, y, 0).applyQuaternion(NEPTUNE_GROUP_QUATERNION);
      vertices.push(point.x, point.y, point.z);
      continue;
    }
    for (
      let longitudeIndex = 0;
      longitudeIndex < NEPTUNE_COLLIDER_LONGITUDE_STEPS;
      longitudeIndex += 1
    ) {
      const theta =
        (longitudeIndex / NEPTUNE_COLLIDER_LONGITUDE_STEPS) *
        Math.PI *
        2;
      point
        .set(
          Math.cos(theta) * ringRadius,
          y,
          Math.sin(theta) * ringRadius,
        )
        .applyQuaternion(NEPTUNE_GROUP_QUATERNION);
      vertices.push(point.x, point.y, point.z);
    }
  }
  return vertices;
})();

export function PlanetaryColliders() {
  const tritonBodyRef = useRef<RapierRigidBody>(null);
  const { tritonPosition } = useSceneSystem();
  const initialTritonPosition = useMemo(
    () => computeTritonPosition3D(0),
    [],
  );
  const scratchPosition = useMemo(() => new Vector3(), []);
  const scratchRotation = useMemo(() => new Quaternion(), []);

  useFrame(() => {
    if (!tritonBodyRef.current) {
      return;
    }
    computeTritonPosition3D(
      simClock.daysSinceJ2000,
      scratchPosition,
    );
    tritonPosition.current.copy(scratchPosition);
    tritonBodyRef.current.setNextKinematicTranslation(scratchPosition);
    tritonBodyRef.current.setNextKinematicRotation(scratchRotation);
  });

  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <ConvexHullCollider args={[NEPTUNE_COLLIDER_VERTICES]} />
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
