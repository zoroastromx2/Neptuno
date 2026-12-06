"use client";

import { useEffect, useMemo } from "react";
import {
  useFrame,
  type ThreeEvent,
} from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  DoubleSide,
  Mesh,
  NoColorSpace,
  type BufferGeometry,
  type MeshStandardMaterial,
  type Texture,
} from "three";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { simClock } from "@/math/simClock";
import { TRITON_RADIUS_WORLD } from "@/math/neptuneConstants";
import { liveSunDirection } from "@/math/neptuneSeasons";
import { createTritonMaterial } from "@/shaders/tsl/createTritonMaterial";
import { assetPath } from "@/lib/assetPath";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const TRITON_MODEL_URL = assetPath("/models/Triton_1_2707.glb");

interface TritonModel {
  geometry: BufferGeometry;
  surfaceMap: Texture;
}

function useTritonModel(): TritonModel {
  const { scene } = useGLTF(TRITON_MODEL_URL);

  return useMemo(() => {
    const meshes: Mesh[] = [];
    scene.traverse((object) => {
      if (object instanceof Mesh) {
        meshes.push(object);
      }
    });
    const sourceMesh = meshes[0];
    if (!sourceMesh) {
      throw new Error("Triton_1_2707.glb no contiene una malla");
    }

    sourceMesh.updateWorldMatrix(true, false);
    const geometry = sourceMesh.geometry.clone();
    geometry.applyMatrix4(sourceMesh.matrixWorld);
    geometry.computeBoundingSphere();
    const bounds = geometry.boundingSphere;
    if (!bounds) {
      throw new Error("Triton_1_2707.glb no contiene geometría válida");
    }
    const scale = TRITON_RADIUS_WORLD / bounds.radius;
    geometry.translate(-bounds.center.x, -bounds.center.y, -bounds.center.z);
    geometry.scale(scale, scale, scale);
    geometry.computeBoundingSphere();

    const sourceMaterial = Array.isArray(sourceMesh.material)
      ? sourceMesh.material[0]
      : sourceMesh.material;
    const surfaceMap = (sourceMaterial as MeshStandardMaterial).map;
    if (!surfaceMap) {
      throw new Error("Triton_1_2707.glb no contiene textura difusa");
    }
    // La conversión sRGB -> lineal se hace en el shader TSL para que el
    // resultado sea idéntico en los backends WebGPU y WebGL 2.
    surfaceMap.colorSpace = NoColorSpace;

    return { geometry, surfaceMap };
  }, [scene]);
}

export function Triton() {
  const { tritonPosition, tritonGroupRef } = useSceneSystem();
  const showOuterMoons = useSimStore((state) => state.showOuterMoons);
  const selectMoon = useSimStore((state) => state.selectMoon);
  const { geometry, surfaceMap } = useTritonModel();
  const { material, uSunDirection } = useMemo(
    () => createTritonMaterial(surfaceMap),
    [surfaceMap],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame(() => {
    if (!tritonGroupRef.current) {
      return;
    }
    tritonGroupRef.current.position.copy(tritonPosition.current);
    tritonGroupRef.current.rotation.y = simClock.shaderTimeSec * 0.006;
    uSunDirection.value.copy(liveSunDirection);
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    neptuneAudio.playUiClick("select");
    selectMoon("triton");
  };

  return (
    <group ref={tritonGroupRef} visible={showOuterMoons}>
      <mesh geometry={geometry} material={material} onClick={handleClick} />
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
