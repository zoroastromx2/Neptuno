"use client";

import { useMemo, useRef } from "react";
import type { RapierRigidBody } from "@react-three/rapier";
import { Group, Vector3, type Object3D } from "three";
import { getTritonOrbitPosition } from "@/math/neptuneConstants";
import { SceneSystemProvider, type SceneSystemRefs } from "./SceneContext";
import { NeptuneCanvas } from "./NeptuneCanvas";

export default function NeptuneExperience() {
  const initialTritonPosition = useMemo(() => getTritonOrbitPosition(0), []);
  const tritonPosition = useRef<Vector3>(initialTritonPosition);
  const probeBodyRef = useRef<RapierRigidBody | null>(null);
  const neptuneGroupRef = useRef<Group | null>(null);
  const voyagerInstrumentRef = useRef<Object3D | null>(null);

  const sceneRefs = useMemo<SceneSystemRefs>(
    () => ({
      tritonPosition,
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
