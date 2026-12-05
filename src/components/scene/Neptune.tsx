"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import {
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  NEPTUNE_ROTATION_PERIOD_S,
} from "@/math/neptuneConstants";
import { MS_PER_DAY, simClock } from "@/math/simClock";
import { createNeptuneMaterial } from "@/shaders/tsl/createNeptuneMaterial";
import { useSceneSystem } from "./SceneContext";
import { useSimStore } from "@/store/useSimStore";

export function Neptune() {
  const meshRef = useRef<Mesh>(null);
  const tritonPosition = useSceneSystem().tritonPosition;
  const colorPalette = useSimStore((state) => state.colorPalette);

  const materialBundle = useMemo(
    () => createNeptuneMaterial(tritonPosition.current),
    [tritonPosition],
  );
  const { material, uColorMode, uTritonPosition } = materialBundle;

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame(() => {
    uColorMode.value = colorPalette === "TRUE_COLOR" ? 0 : 1;
    uTritonPosition.value.copy(tritonPosition.current);
    if (meshRef.current) {
      const worldRotationPeriod =
        NEPTUNE_ROTATION_PERIOD_S / (MS_PER_DAY / 1_000);
      meshRef.current.rotation.y =
        (simClock.daysSinceJ2000 / worldRotationPeriod) *
        Math.PI *
        2;
    }
  });

  return (
    <mesh
      ref={meshRef}
      material={material}
      scale={[
        NEPTUNE_RADIUS_WORLD,
        NEPTUNE_POLAR_RADIUS_WORLD,
        NEPTUNE_RADIUS_WORLD,
      ]}
    >
      <sphereGeometry args={[1, 220, 128]} />
    </mesh>
  );
}
