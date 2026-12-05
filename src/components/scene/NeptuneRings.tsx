"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Quaternion, RingGeometry, Vector3 } from "three";
import {
  NEPTUNE_RADIUS_WORLD,
  SUN_DIRECTION,
} from "@/math/neptuneConstants";
import { resonanceClock } from "@/math/resonanceClock";
import { createNeptuneRingsMaterial } from "@/shaders/tsl/createNeptuneRingsMaterial";
import { useSceneSystem } from "./SceneContext";

const _invQuat = new Quaternion();
const _localSun = new Vector3();

export function NeptuneRings() {
  const { neptuneGroupRef } = useSceneSystem();
  const ringsBundle = useMemo(
    () => createNeptuneRingsMaterial(NEPTUNE_RADIUS_WORLD),
    [],
  );
  const { material, uniforms } = ringsBundle;
  const { uSunDirection, uLocalSunDir, uArcPhaseRad } = uniforms;
  const geometry = useMemo(() => {
    const ringGeometry = new RingGeometry(
      1.45 * NEPTUNE_RADIUS_WORLD,
      2.75 * NEPTUNE_RADIUS_WORLD,
      256,
      1,
    );
    ringGeometry.rotateX(-Math.PI / 2);
    return ringGeometry;
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
      geometry.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    const neptuneGroup = neptuneGroupRef.current;
    if (!neptuneGroup) {
      return;
    }
    uSunDirection.value.copy(SUN_DIRECTION);
    uArcPhaseRad.value = resonanceClock.arcPhaseRad;
    _invQuat.copy(neptuneGroup.quaternion).invert();
    _localSun.copy(SUN_DIRECTION).applyQuaternion(_invQuat).normalize();
    uLocalSunDir.value.copy(_localSun);
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      renderOrder={2}
      frustumCulled={false}
    />
  );
}
