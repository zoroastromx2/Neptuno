"use client";

import { useMemo, useRef } from "react";
import type { RapierRigidBody } from "@react-three/rapier";
import { Group, Vector3, type Object3D } from "three";
import { computeTritonPosition3D } from "@/math/neptuneConstants";
import { MINOR_NEPTUNE_MOONS } from "@/data/neptuneMoonsCatalog";
import { SceneSystemProvider, type SceneSystemRefs } from "./SceneContext";
import { NeptuneCanvas } from "./NeptuneCanvas";

export default function NeptuneExperience() {
  const initialTritonPosition = useMemo(
    () => computeTritonPosition3D(0),
    [],
  );
  const tritonPosition = useRef<Vector3>(initialTritonPosition);
  const tritonGroupRef = useRef<Group | null>(null);
  const moonPositions = useRef(
    new Map(
      MINOR_NEPTUNE_MOONS.map((moon) => [moon.id, new Vector3()]),
    ),
  );
  const probeBodyRef = useRef<RapierRigidBody | null>(null);
  const neptuneGroupRef = useRef<Group | null>(null);
  const voyagerInstrumentRef = useRef<Object3D | null>(null);

  const sceneRefs = useMemo<SceneSystemRefs>(
    () => ({
      tritonPosition,
      tritonGroupRef,
      moonPositions,
      probeBodyRef,
      neptuneGroupRef,
      voyagerInstrumentRef,
    }),
    [],
  );

  return (
    <SceneSystemProvider value={sceneRefs}>
      <NeptuneCanvas />
    </SceneSystemProvider>
  );
}
