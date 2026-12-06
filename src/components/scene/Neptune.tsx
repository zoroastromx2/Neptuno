"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  Group,
  Mesh,
  NoColorSpace,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type MeshStandardMaterial,
  type Texture,
} from "three";
import type { GLTFLoader, GLTFParser } from "three-stdlib";
import {
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_POLAR_RADIUS_RATIO,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  NEPTUNE_ROTATION_PERIOD_S,
} from "@/math/neptuneConstants";
import { liveSunDirection } from "@/math/neptuneSeasons";
import { MS_PER_DAY, simClock } from "@/math/simClock";
import { createNeptuneCirrusMaterial } from "@/shaders/tsl/createNeptuneCirrusMaterial";
import { createNeptuneMaterial } from "@/shaders/tsl/createNeptuneMaterial";
import { uSimShaderTime } from "@/shaders/tsl/simTimeUniform";
import { assetPath } from "@/lib/assetPath";
import { createSpecularGlossinessPlugin } from "@/lib/gltfSpecularGlossiness";
import { useSceneSystem } from "./SceneContext";
import { useSimStore } from "@/store/useSimStore";

const NEPTUNE_MODEL_URL = assetPath("/models/neptune.glb");
const CIRRUS_SHELL_SCALE = [
  1.0075,
  1.0075 * NEPTUNE_POLAR_RADIUS_RATIO,
  1.0075,
] as const;

const _bodyQuat = new Quaternion();
const _invBodyQuat = new Quaternion();
const _localSunDir = new Vector3();
const _upAxis = new Vector3(0, 1, 0);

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
  const bodyGroupRef = useRef<Group>(null);
  const cirrusMeshRef = useRef<Mesh>(null);
  const auroraVisibilityRef = useRef(1);
  const cirrusVisibilityRef = useRef(1);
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
    uSunDirection,
    uTritonPosition,
    uAuroraVisibility,
    uLocalSunDir,
    uCirrusVisibility: neptuneCirrusVisibility,
  } = materialBundle;
  const cirrusGeometry = useMemo(
    () => new SphereGeometry(NEPTUNE_RADIUS_WORLD, 96, 64),
    [],
  );
  const cirrusBundle = useMemo(
    () => createNeptuneCirrusMaterial(tritonPosition.current),
    [tritonPosition],
  );
  const { material: cirrusMaterial, uniforms: cirrusUniforms } =
    cirrusBundle;
  const {
    uColorMode: cirrusColorMode,
    uSunDirection: cirrusSunDirection,
    uCirrusVisibility: cirrusVisibility,
    uTritonPos: cirrusTritonPos,
  } = cirrusUniforms;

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

  useEffect(() => {
    return () => {
      cirrusGeometry.dispose();
      cirrusMaterial.dispose();
    };
  }, [cirrusGeometry, cirrusMaterial]);

  useFrame((_, delta) => {
    uColorMode.value = colorPalette === "TRUE_COLOR" ? 0 : 1;
    cirrusColorMode.value =
      colorPalette === "TRUE_COLOR" ? 0 : 1;
    uTritonPosition.value.copy(tritonPosition.current);
    cirrusTritonPos.value.copy(tritonPosition.current);
    uSunDirection.value.copy(liveSunDirection);
    cirrusSunDirection.value.copy(liveSunDirection);
    uSimShaderTime.value = simClock.shaderTimeSec;

    const state = useSimStore.getState();
    const targetAuroraVisibility = state.showAuroras
      ? 1
      : 0;
    auroraVisibilityRef.current +=
      (targetAuroraVisibility - auroraVisibilityRef.current) *
      (1 - Math.exp(-8 * delta));
    uAuroraVisibility.value = auroraVisibilityRef.current;

    const targetCirrusVisibility = state.showMethaneCirrus
      ? 1
      : 0;
    cirrusVisibilityRef.current +=
      (targetCirrusVisibility - cirrusVisibilityRef.current) *
      (1 - Math.exp(-8 * delta));
    const currentCirrusVisibility =
      cirrusVisibilityRef.current;
    neptuneCirrusVisibility.value = currentCirrusVisibility;
    cirrusVisibility.value = currentCirrusVisibility;
    if (cirrusMeshRef.current) {
      cirrusMeshRef.current.visible =
        currentCirrusVisibility > 0.004;
    }

    let bodyRotation = 0;
    if (bodyGroupRef.current) {
      const worldRotationPeriod =
        NEPTUNE_ROTATION_PERIOD_S / (MS_PER_DAY / 1_000);
      bodyRotation =
        (simClock.daysSinceJ2000 / worldRotationPeriod) *
        Math.PI *
        2;
      bodyGroupRef.current.rotation.y = bodyRotation;
    }

    _bodyQuat
      .setFromAxisAngle(_upAxis, bodyRotation)
      .premultiply(NEPTUNE_GROUP_QUATERNION);
    _invBodyQuat.copy(_bodyQuat).invert();
    _localSunDir
      .copy(liveSunDirection)
      .applyQuaternion(_invBodyQuat)
      .normalize();
    uLocalSunDir.value.copy(_localSunDir);
  });

  return (
    <group ref={bodyGroupRef}>
      <mesh
        geometry={geometry}
        material={material}
        scale={[
          NEPTUNE_RADIUS_WORLD,
          NEPTUNE_POLAR_RADIUS_WORLD,
          NEPTUNE_RADIUS_WORLD,
        ]}
      />
      <mesh
        ref={cirrusMeshRef}
        geometry={cirrusGeometry}
        material={cirrusMaterial}
        scale={CIRRUS_SHELL_SCALE}
        renderOrder={1}
      />
    </group>
  );
}
