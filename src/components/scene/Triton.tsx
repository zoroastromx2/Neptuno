"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  useFrame,
  type ThreeEvent,
} from "@react-three/fiber";
import { DoubleSide, type Group } from "three";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { simClock } from "@/math/simClock";
import { TRITON_RADIUS_WORLD } from "@/math/neptuneConstants";
import { createTritonMaterial } from "@/shaders/tsl/createTritonMaterial";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

export function Triton() {
  const groupRef = useRef<Group>(null);
  const tritonPosition = useSceneSystem().tritonPosition;
  const showOuterMoons = useSimStore((state) => state.showOuterMoons);
  const selectMoon = useSimStore((state) => state.selectMoon);
  const { material } = useMemo(() => createTritonMaterial(), []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame(() => {
    if (!groupRef.current) {
      return;
    }
    groupRef.current.position.copy(tritonPosition.current);
    groupRef.current.rotation.y = simClock.shaderTimeSec * 0.006;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    neptuneAudio.playUiClick("select");
    selectMoon("triton");
  };

  return (
    <group ref={groupRef} visible={showOuterMoons}>
      <mesh material={material} onClick={handleClick}>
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
