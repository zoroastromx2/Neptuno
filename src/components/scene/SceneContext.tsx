"use client";

import { createContext, useContext, type MutableRefObject } from "react";
import type { RapierRigidBody } from "@react-three/rapier";
import type { Group, Object3D, Vector3 } from "three";

export interface SceneSystemRefs {
  tritonPosition: MutableRefObject<Vector3>;
  tritonGroupRef: MutableRefObject<Group | null>;
  moonPositions: MutableRefObject<Map<string, Vector3>>;
  probeBodyRef: MutableRefObject<RapierRigidBody | null>;
  neptuneGroupRef: MutableRefObject<Group | null>;
  voyagerInstrumentRef: MutableRefObject<Object3D | null>;
}

const SceneContext = createContext<SceneSystemRefs | null>(null);

export const SceneSystemProvider = SceneContext.Provider;

export function useSceneSystem(): SceneSystemRefs {
  const value = useContext(SceneContext);
  if (!value) {
    throw new Error("useSceneSystem must be used inside SceneSystemProvider");
  }
  return value;
}
