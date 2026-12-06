"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Quaternion,
  RingGeometry,
  Vector3,
  type Mesh,
} from "three";
import {
  NEPTUNE_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { resonanceClock } from "@/math/resonanceClock";
import { liveSunDirection } from "@/math/neptuneSeasons";
import { createNeptuneRingsMaterial } from "@/shaders/tsl/createNeptuneRingsMaterial";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const _invQuat = new Quaternion();
const _localSun = new Vector3();

export function NeptuneRings() {
  const { neptuneGroupRef } = useSceneSystem();
  const ringsRef = useRef<Mesh>(null);
  const ringVisibilityRef = useRef(1);
  const resonanceVisibilityRef = useRef(1);
  const ringsBundle = useMemo(
    () => createNeptuneRingsMaterial(NEPTUNE_RADIUS_WORLD),
    [],
  );
  const { material, uniforms } = ringsBundle;
  const {
    uSunDirection,
    uLocalSunDir,
    uArcPhaseRad,
    uRingVisibility,
    uResonanceVisibility,
  } = uniforms;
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

  useFrame((_, delta) => {
    const neptuneGroup = neptuneGroupRef.current;
    if (!neptuneGroup) {
      return;
    }
    const state = useSimStore.getState();
    const damping = 1 - Math.exp(-8 * delta);
    ringVisibilityRef.current +=
      ((state.showRings ? 1 : 0) - ringVisibilityRef.current) *
      damping;
    resonanceVisibilityRef.current +=
      ((state.showResonanceOverlay ? 1 : 0) -
        resonanceVisibilityRef.current) *
      damping;
    uRingVisibility.value = ringVisibilityRef.current;
    uResonanceVisibility.value =
      resonanceVisibilityRef.current;
    if (ringsRef.current) {
      ringsRef.current.visible =
        ringVisibilityRef.current > 0.004;
    }
    uSunDirection.value.copy(liveSunDirection);
    uArcPhaseRad.value = resonanceClock.arcPhaseRad;
    _invQuat.copy(neptuneGroup.quaternion).invert();
    _localSun
      .copy(liveSunDirection)
      .applyQuaternion(_invQuat)
      .normalize();
    uLocalSunDir.value.copy(_localSun);
  });

  return (
    <mesh
      ref={ringsRef}
      geometry={geometry}
      material={material}
      renderOrder={2}
      frustumCulled={false}
    />
  );
}
