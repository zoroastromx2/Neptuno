"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  Mesh,
  NoColorSpace,
  type BufferGeometry,
  type MeshStandardMaterial,
  type Texture,
} from "three";
import type { GLTFLoader, GLTFParser } from "three-stdlib";
import {
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  NEPTUNE_ROTATION_PERIOD_S,
} from "@/math/neptuneConstants";
import { MS_PER_DAY, simClock } from "@/math/simClock";
import { createNeptuneMaterial } from "@/shaders/tsl/createNeptuneMaterial";
import { assetPath } from "@/lib/assetPath";
import { createSpecularGlossinessPlugin } from "@/lib/gltfSpecularGlossiness";
import { useSceneSystem } from "./SceneContext";
import { useSimStore } from "@/store/useSimStore";

const NEPTUNE_MODEL_URL = assetPath("/models/neptune.glb");

// Modelo: "Neptune" por Akshat (Sketchfab), CC-BY-4.0.
const registerSpecularGlossiness = (parser: GLTFParser) =>
  createSpecularGlossinessPlugin(parser);

const extendNeptuneLoader = (loader: GLTFLoader) => {
  loader.register(registerSpecularGlossiness);
};

interface NeptuneModel {
  geometry: BufferGeometry;
  surfaceMap: Texture;
}

function useNeptuneModel(): NeptuneModel {
  const { scene } = useGLTF(
    NEPTUNE_MODEL_URL,
    false,
    false,
    extendNeptuneLoader,
  );

  return useMemo(() => {
    const meshes: Mesh[] = [];
    scene.traverse((object) => {
      if (object instanceof Mesh) {
        meshes.push(object);
      }
    });
    const sourceMesh = meshes[0];
    if (!sourceMesh) {
      throw new Error("neptune.glb no contiene una malla planetaria");
    }

    sourceMesh.updateWorldMatrix(true, false);
    const geometry = sourceMesh.geometry.clone();
    geometry.applyMatrix4(sourceMesh.matrixWorld);
    geometry.computeBoundingSphere();
    const bounds = geometry.boundingSphere;
    if (!bounds) {
      throw new Error("neptune.glb no contiene geometría válida");
    }
    geometry.translate(-bounds.center.x, -bounds.center.y, -bounds.center.z);
    geometry.scale(1 / bounds.radius, 1 / bounds.radius, 1 / bounds.radius);
    geometry.computeBoundingSphere();

    const sourceMaterial = Array.isArray(sourceMesh.material)
      ? sourceMesh.material[0]
      : sourceMesh.material;
    const surfaceMap = (sourceMaterial as MeshStandardMaterial).map;
    if (!surfaceMap) {
      throw new Error("neptune.glb no contiene textura difusa");
    }
    // La conversión sRGB -> lineal se hace en el shader TSL para que el
    // resultado sea idéntico en los backends WebGPU y WebGL 2.
    surfaceMap.colorSpace = NoColorSpace;

    return { geometry, surfaceMap };
  }, [scene]);
}

export function Neptune() {
  const meshRef = useRef<Mesh>(null);
  const auroraVisibilityRef = useRef(1);
  const tritonPosition = useSceneSystem().tritonPosition;
  const colorPalette = useSimStore((state) => state.colorPalette);
  const { geometry, surfaceMap } = useNeptuneModel();

  const materialBundle = useMemo(
    () => createNeptuneMaterial(tritonPosition.current, surfaceMap),
    [tritonPosition, surfaceMap],
  );
  const {
    material,
    uColorMode,
    uTritonPosition,
    uAuroraVisibility,
  } = materialBundle;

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

  useFrame((_, delta) => {
    uColorMode.value = colorPalette === "TRUE_COLOR" ? 0 : 1;
    uTritonPosition.value.copy(tritonPosition.current);
    const targetAuroraVisibility = useSimStore.getState()
      .showAuroras
      ? 1
      : 0;
    auroraVisibilityRef.current +=
      (targetAuroraVisibility - auroraVisibilityRef.current) *
      (1 - Math.exp(-8 * delta));
    uAuroraVisibility.value = auroraVisibilityRef.current;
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
      geometry={geometry}
      material={material}
      scale={[
        NEPTUNE_RADIUS_WORLD,
        NEPTUNE_POLAR_RADIUS_WORLD,
        NEPTUNE_RADIUS_WORLD,
      ]}
    />
  );
}
