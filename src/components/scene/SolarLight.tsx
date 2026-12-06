"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { DirectionalLight } from "three";
import { liveSunDirection } from "@/math/neptuneSeasons";

const SUN_LIGHT_DISTANCE = 1_000;

export function SolarLight() {
  const lightRef = useRef<DirectionalLight>(null);

  useFrame(() => {
    if (!lightRef.current) {
      return;
    }
    lightRef.current.position
      .copy(liveSunDirection)
      .multiplyScalar(SUN_LIGHT_DISTANCE);
  });

  return (
    <directionalLight
      ref={lightRef}
      position={[SUN_LIGHT_DISTANCE, 0, 0]}
      intensity={1.85}
      color="#e8f3ff"
    />
  );
}
