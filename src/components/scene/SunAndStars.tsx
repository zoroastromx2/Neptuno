"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import {
  DEG2RAD,
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  TRITON_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { liveSunDirection } from "@/math/neptuneSeasons";
import { createGalacticSkyMaterial } from "@/shaders/tsl/createGalacticSkyMaterial";
import { createSpectralStarMaterial } from "@/shaders/tsl/createSpectralStarMaterial";
import { createDistantSunMaterial } from "@/shaders/tsl/createDistantSunMaterial";
import { createSpectralStarGeometry } from "@/data/spectralStarField";
import { sunFlareState } from "@/math/sunFlareState";
import { useSceneSystem } from "./SceneContext";
import { useSimStore } from "@/store/useSimStore";

const SKY_SHELL_RATIO = 0.94;
const STAR_SHELL_RATIO = 0.78;
const SUN_SHELL_RATIO = 0.72;
const SUN_GLARE_DIAMETER_DEG = 1.2;
const NEPTUNE_INV_QUAT = NEPTUNE_GROUP_QUATERNION.clone().invert();
const sunWorldPosScratch = new Vector3();
const sunNdcScratch = new Vector3();
const camForwardScratch = new Vector3();
const SUN_FORWARD = new Vector3(0, 0, 1);

export function SunAndStars() {
  const camera = useThree(
    (state) => state.camera,
  ) as PerspectiveCamera;
  const tritonPosition = useSceneSystem().tritonPosition;
  const groupRef = useRef<Group>(null);
  const starMeshRef = useRef<InstancedMesh>(null);
  const sunMeshRef = useRef<Mesh>(null);
  const exposureRef = useRef(1);
  const fovScaleRef = useRef(1);
  const zodiacalRef = useRef(1);

  const skyBundle = useMemo(createGalacticSkyMaterial, []);
  const sunBundle = useMemo(createDistantSunMaterial, []);
  const starField = useMemo(createSpectralStarGeometry, []);
  const skyGeometry = useMemo(() => new SphereGeometry(1, 64, 48), []);
  const sunGeometry = useMemo(() => new PlaneGeometry(1, 1), []);
  const starBundle = useMemo(
    () => createSpectralStarMaterial(camera.far * STAR_SHELL_RATIO),
    [camera.far],
  );

  const radii = useMemo(() => {
    const far = camera.far;
    const sunRadius = far * SUN_SHELL_RATIO;
    return {
      sky: far * SKY_SHELL_RATIO,
      sun: sunRadius,
      sunQuad:
        sunRadius *
        Math.tan((SUN_GLARE_DIAMETER_DEG * DEG2RAD) / 2) *
        2,
    };
  }, [camera.far]);

  const scratch = useMemo(
    () => ({
      cameraDir: new Vector3(),
      localOrigin: new Vector3(),
      localSunDir: new Vector3(),
      tritonDelta: new Vector3(),
      sunBackDirection: new Vector3(),
      sunQuaternion: new Quaternion(),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      skyBundle.material.dispose();
      starBundle.material.dispose();
      sunBundle.material.dispose();
      starField.geometry.dispose();
      starMeshRef.current?.dispose();
      skyGeometry.dispose();
      sunGeometry.dispose();
    };
  }, [
    skyBundle,
    skyGeometry,
    starBundle,
    starField,
    sunBundle,
    sunGeometry,
  ]);

  useFrame((_state, delta) => {
    const group = groupRef.current;
    if (!group) {
      return;
    }

    group.position.copy(camera.position);
    if (sunMeshRef.current) {
      sunMeshRef.current.position
        .copy(liveSunDirection)
        .multiplyScalar(radii.sun);
      scratch.sunBackDirection
        .copy(liveSunDirection)
        .negate();
      scratch.sunQuaternion.setFromUnitVectors(
        SUN_FORWARD,
        scratch.sunBackDirection,
      );
      sunMeshRef.current.quaternion.copy(
        scratch.sunQuaternion,
      );
    }
    skyBundle.uniforms.uSunDirection.value.copy(
      liveSunDirection,
    );
    camera.getWorldDirection(camForwardScratch);

    scratch.localOrigin
      .copy(camera.position)
      .applyQuaternion(NEPTUNE_INV_QUAT);
    scratch.localSunDir
      .copy(liveSunDirection)
      .applyQuaternion(NEPTUNE_INV_QUAT);
    scratch.localOrigin.set(
      scratch.localOrigin.x / NEPTUNE_RADIUS_WORLD,
      scratch.localOrigin.y / NEPTUNE_POLAR_RADIUS_WORLD,
      scratch.localOrigin.z / NEPTUNE_RADIUS_WORLD,
    );
    scratch.localSunDir.set(
      scratch.localSunDir.x / NEPTUNE_RADIUS_WORLD,
      scratch.localSunDir.y / NEPTUNE_POLAR_RADIUS_WORLD,
      scratch.localSunDir.z / NEPTUNE_RADIUS_WORLD,
    );
    const sunDirLenSq = scratch.localSunDir.lengthSq();
    const originDotSun = scratch.localOrigin.dot(
      scratch.localSunDir,
    );
    const closestT = -originDotSun / sunDirLenSq;
    const perpSq =
      scratch.localOrigin.lengthSq() -
      (originDotSun * originDotSun) / sunDirLenSq;
    const neptuneVisibility =
      closestT > 0
        ? MathUtils.smoothstep(
            Math.sqrt(Math.max(perpSq, 0)),
            0.94,
            1.06,
          )
        : 1;

    scratch.tritonDelta
      .copy(tritonPosition.current)
      .sub(camera.position);
    const tritonAlong = scratch.tritonDelta.dot(
      liveSunDirection,
    );
    const tritonVisibility =
      tritonAlong > 0
        ? MathUtils.smoothstep(
            Math.sqrt(
              Math.max(
                scratch.tritonDelta.lengthSq() -
                  tritonAlong * tritonAlong,
                0,
              ),
            ) / TRITON_RADIUS_WORLD,
            0.9,
            1.1,
          )
        : 1;
    const sunVisibility = Math.min(
      neptuneVisibility,
      tritonVisibility,
    );
    sunBundle.uSunVisibility.value = sunVisibility;
    sunFlareState.sunVisibility = sunVisibility;
    sunFlareState.limbGrazing =
      sunVisibility > 0.01 && sunVisibility < 0.65
        ? Math.sin(
            ((sunVisibility - 0.01) / 0.64) * Math.PI,
          )
        : 0;

    camera.updateMatrixWorld();
    sunWorldPosScratch
      .copy(camera.position)
      .addScaledVector(liveSunDirection, 1000.0);
    sunNdcScratch.copy(sunWorldPosScratch).project(camera);
    sunFlareState.screenX = sunNdcScratch.x * 0.5 + 0.5;
    sunFlareState.screenY = 0.5 - sunNdcScratch.y * 0.5;
    sunFlareState.inFrontOfCamera =
      camForwardScratch.dot(liveSunDirection) > 0.02 ? 1 : 0;

    const sunGlare =
      Math.pow(
        Math.max(0, camForwardScratch.dot(liveSunDirection)),
        3,
      ) * sunVisibility;
    const distance = Math.max(
      camera.position.length(),
      NEPTUNE_RADIUS_WORLD * 1.01,
    );
    const angularRadius = Math.atan2(
      NEPTUNE_RADIUS_WORLD,
      distance,
    );
    const halfFov = Math.max(
      (camera.fov * DEG2RAD) / 2,
      0.001,
    );
    const planetFill = Math.min(
      1,
      angularRadius / halfFov,
    );
    scratch.cameraDir.copy(camera.position).normalize();
    const daySide = MathUtils.smoothstep(
      scratch.cameraDir.dot(liveSunDirection),
      -0.15,
      0.55,
    );
    const planetGlare = planetFill * daySide * 0.75;

    const mode = useSimStore.getState().skyExposureMode;
    const glare = Math.max(sunGlare, planetGlare);
    let targetExposure =
      mode === "REALISTIC_DARK"
        ? 0.55 - glare * 0.15
        : mode === "DEEP_FIELD"
          ? 1.55
          : 1.45 -
            Math.max(sunGlare, planetGlare * 0.85) * 1.07;
    targetExposure = Math.min(
      1.55,
      Math.max(0.38, targetExposure),
    );

    const exposureDamping = 1 - Math.exp(-delta * 1.4);
    exposureRef.current +=
      (targetExposure - exposureRef.current) * exposureDamping;
    skyBundle.uniforms.uSkyExposure.value = exposureRef.current;
    starBundle.uniforms.uSkyExposure.value = exposureRef.current;

    const targetFovScale = Math.max(camera.fov, 1) / 45;
    const fovDamping = 1 - Math.exp(-delta * 10);
    fovScaleRef.current +=
      (targetFovScale - fovScaleRef.current) * fovDamping;
    skyBundle.uniforms.uFovScale.value = fovScaleRef.current;
    starBundle.uniforms.uFovScale.value = fovScaleRef.current;
    sunFlareState.fovScale = targetFovScale;

    const zodiacalTarget =
      useSimStore.getState().showZodiacalLight ? 1 : 0;
    const zodiacalDamping = 1 - Math.exp(-delta * 4);
    zodiacalRef.current +=
      (zodiacalTarget - zodiacalRef.current) * zodiacalDamping;
    skyBundle.uniforms.uZodiacalIntensity.value =
      zodiacalRef.current;
  });

  return (
    <group ref={groupRef}>
      <mesh
        geometry={skyGeometry}
        material={skyBundle.material}
        scale={radii.sky}
        frustumCulled={false}
        renderOrder={-10}
      />
      <instancedMesh
        ref={starMeshRef}
        args={[
          starField.geometry,
          starBundle.material,
          starField.count,
        ]}
        frustumCulled={false}
        renderOrder={2}
      />
      <mesh
        ref={sunMeshRef}
        geometry={sunGeometry}
        material={sunBundle.material}
        scale={radii.sunQuad}
        frustumCulled={false}
        renderOrder={3}
      />
    </group>
  );
}
