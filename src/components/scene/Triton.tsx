"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, type Group } from "three";
import { TRITON_RADIUS_WORLD } from "@/math/neptuneConstants";
import { createTritonMaterial } from "@/shaders/tsl/createTritonMaterial";
import { useSceneSystem } from "./SceneContext";

export function Triton() {
  const groupRef = useRef<Group>(null);
  const tritonPosition = useSceneSystem().tritonPosition;
  const { material } = useMemo(() => createTritonMaterial(), []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((state) => {
    if (!groupRef.current) {
      return;
    }
    groupRef.current.position.copy(tritonPosition.current);
    groupRef.current.rotation.y = state.clock.elapsedTime * 0.006;
  });

  return (
    <group ref={groupRef}>
      <mesh material={material}>
        <sphereGeometry args={[TRITON_RADIUS_WORLD, 96, 64]} />
      </mesh>
      <mesh scale={1.024}>
        <sphereGeometry args={[TRITON_RADIUS_WORLD, 48, 32]} />
        <meshBasicMaterial
          color="#4f779c"
          transparent
          opacity={0.06}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
