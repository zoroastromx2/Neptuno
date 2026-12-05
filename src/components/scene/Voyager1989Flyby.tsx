"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, useGLTF } from "@react-three/drei";
import {
  AdditiveBlending,
  Box3,
  DoubleSide,
  MathUtils,
  Mesh,
  Object3D,
  OctahedronGeometry,
  TubeGeometry,
  Vector3,
  type Group,
} from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { mix, uniform, vec3 } from "three/tsl";
import {
  NEPTUNE_RADIUS_WORLD,
  computeMagneticFluxAtProbe,
} from "@/math/neptuneConstants";
import {
  VOYAGER_DUST_CROSSINGS,
  VOYAGER_MILESTONES,
  VOYAGER_TRAJECTORY,
  formatVoyagerMilestoneTime,
  getVoyagerArc,
  getVoyagerMilestoneAtProgress,
  getVoyagerPosition,
  getVoyagerTangent,
} from "@/data/voyager1989Mission";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { createVoyagerTrajectoryMaterial } from "@/shaders/tsl/createTrajectoryMaterial";
import { assetPath } from "@/lib/assetPath";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const FORWARD = new Vector3(0, 0, 1);
const PROBE_AUDIO_MIN_RADIUS = NEPTUNE_RADIUS_WORLD * 1.03;
const PROBE_AUDIO_RADIUS_SPAN = NEPTUNE_RADIUS_WORLD * 1.8;
const VOYAGER_MODEL_URL = assetPath("/models/voyager_2.glb");
const VOYAGER_MODEL_TARGET_LENGTH = 4.5;

// Modelo: "Crusader 5 probe No.2" por qa (Sketchfab), CC-BY-4.0.
function VoyagerGLBModel() {
  const { scene } = useGLTF(VOYAGER_MODEL_URL);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((object) => {
      if (object.name === "Object_4") {
        object.visible = false;
      }
      if (object instanceof Mesh) {
        object.castShadow = false;
        object.receiveShadow = false;
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) {
          if ("emissive" in material && material.emissive) {
            material.emissive.set("#0a1620");
            if ("emissiveIntensity" in material) {
              material.emissiveIntensity = Math.max(
                Number(material.emissiveIntensity) || 0,
                0.55,
              );
            }
          }
        }
      }
    });

    const bounds = new Box3().setFromObject(clone);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const longest = Math.max(size.x, size.y, size.z);
    clone.position.copy(center).multiplyScalar(-1);

    return {
      object: clone,
      scale: VOYAGER_MODEL_TARGET_LENGTH / Math.max(longest, 0.001),
    };
  }, [scene]);

  return (
    <group scale={model.scale}>
      <primitive object={model.object} />
    </group>
  );
}

export function Voyager1989Flyby() {
  const camera = useThree((state) => state.camera);
  const { neptuneGroupRef, voyagerInstrumentRef } = useSceneSystem();

  const voyagerPlaying = useSimStore((state) => state.voyagerPlaying);
  const voyagerSpeed = useSimStore((state) => state.voyagerSpeed);
  const voyagerOpticalView = useSimStore(
    (state) => state.voyagerOpticalView,
  );
  const activeMilestoneId = useSimStore(
    (state) => state.activeMilestoneId,
  );
  const setVoyagerProgress = useSimStore(
    (state) => state.setVoyagerProgress,
  );
  const setVoyagerPlaying = useSimStore(
    (state) => state.setVoyagerPlaying,
  );
  const setActiveMilestoneId = useSimStore(
    (state) => state.setActiveMilestoneId,
  );
  const jumpToMilestone = useSimStore(
    (state) => state.jumpToMilestone,
  );

  const shipGroupRef = useRef<Group>(null);
  const instrumentMountRef = useRef<Object3D>(null);
  const markerMeshRefs = useRef<(Mesh | null)[]>([]);
  const hoveredMilestoneRef = useRef<string | null>(null);
  const progressRef = useRef(useSimStore.getState().voyagerProgress);
  const lastWrittenProgressRef = useRef(progressRef.current);
  const dustTriggeredRef = useRef([false, false]);

  const scratch = useMemo(
    () => ({
      shipPosition: new Vector3(),
      tangent: new Vector3(),
    }),
    [],
  );

  const trajectoryMaterial = useMemo(
    () => createVoyagerTrajectoryMaterial(),
    [],
  );
  const trajectoryGeometry = useMemo(
    () =>
      new TubeGeometry(VOYAGER_TRAJECTORY, 260, 0.045, 8, false),
    [],
  );
  const markerGeometry = useMemo(
    () => new OctahedronGeometry(0.55, 0),
    [],
  );
  const milestonePositions = useMemo(
    () => VOYAGER_MILESTONES.map((milestone) =>
      getVoyagerPosition(milestone.t),
    ),
    [],
  );
  const markerVisuals = useMemo(
    () =>
      VOYAGER_MILESTONES.map(() => {
        const uGlow = uniform(0.3);
        const material = new MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          side: DoubleSide,
        });
        material.colorNode = mix(
          vec3(0.08, 0.38, 0.5),
          vec3(0.55, 1.1, 1.35),
          uGlow,
        );
        return { material, uGlow };
      }),
    [],
  );

  useEffect(() => {
    voyagerInstrumentRef.current = instrumentMountRef.current;
    return () => {
      voyagerInstrumentRef.current = null;
    };
  }, [voyagerInstrumentRef]);

  useEffect(() => {
    if (voyagerOpticalView) {
      hoveredMilestoneRef.current = null;
      document.body.style.cursor = "";
    }
  }, [voyagerOpticalView]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
    };
  }, []);

  useEffect(() => {
    return () => {
      trajectoryMaterial.material.dispose();
      trajectoryGeometry.dispose();
      markerGeometry.dispose();
      for (const visual of markerVisuals) {
        visual.material.dispose();
      }
    };
  }, [
    markerGeometry,
    markerVisuals,
    trajectoryGeometry,
    trajectoryMaterial,
  ]);

  useFrame((state, delta) => {
    const stateProgress = useSimStore.getState().voyagerProgress;
    if (
      Math.abs(stateProgress - lastWrittenProgressRef.current) > 1e-5
    ) {
      progressRef.current = stateProgress;
      lastWrittenProgressRef.current = stateProgress;
    }

    if (voyagerPlaying) {
      progressRef.current = Math.min(
        1,
        progressRef.current + voyagerSpeed * delta,
      );
      if (progressRef.current >= 1) {
        setVoyagerPlaying(false);
      }
    }

    if (
      Math.abs(progressRef.current - lastWrittenProgressRef.current) >
      1e-6
    ) {
      lastWrittenProgressRef.current = progressRef.current;
      setVoyagerProgress(progressRef.current);
    }

    const progress = progressRef.current;
    getVoyagerPosition(progress, scratch.shipPosition);
    getVoyagerTangent(progress, scratch.tangent).normalize();

    if (shipGroupRef.current) {
      shipGroupRef.current.position.copy(scratch.shipPosition);
      shipGroupRef.current.quaternion.setFromUnitVectors(
        FORWARD,
        scratch.tangent,
      );
      const distance = camera.position.distanceTo(
        scratch.shipPosition,
      );
      const targetScale = MathUtils.clamp(distance / 26, 0.35, 1.15);
      const currentScale = shipGroupRef.current.scale.x;
      const blend = 1 - Math.exp(-delta * 8);
      shipGroupRef.current.scale.setScalar(
        currentScale + (targetScale - currentScale) * blend,
      );
    }

    trajectoryMaterial.uniforms.uProgress.value =
      getVoyagerArc(progress);

    const currentMilestone = getVoyagerMilestoneAtProgress(progress);
    if (currentMilestone.id !== activeMilestoneId) {
      setActiveMilestoneId(currentMilestone.id);
    }

    for (let index = 0; index < markerVisuals.length; index += 1) {
      const milestone = VOYAGER_MILESTONES[index];
      const active = milestone.id === currentMilestone.id;
      const hovered = milestone.id === hoveredMilestoneRef.current;
      markerVisuals[index].uGlow.value = active
        ? 0.8
        : hovered
          ? 0.55
          : 0.18 + Math.sin(state.clock.elapsedTime * 2.1 + index) * 0.05;
      const markerMesh = markerMeshRefs.current[index];
      if (markerMesh) {
        markerMesh.visible = !active;
        const distance = camera.position.distanceTo(
          milestonePositions[index],
        );
        markerMesh.scale.setScalar(
          MathUtils.clamp(distance / 45, 0.5, 2.5),
        );
      }
    }

    for (let index = 0; index < VOYAGER_DUST_CROSSINGS.length; index += 1) {
      const inside =
        Math.abs(progress - VOYAGER_DUST_CROSSINGS[index]) <= 0.03;
      if (inside && !dustTriggeredRef.current[index]) {
        dustTriggeredRef.current[index] = true;
        neptuneAudio.triggerRingDustBurst(1.0);
      } else if (!inside) {
        dustTriggeredRef.current[index] = false;
      }
    }

    const neptuneGroup = neptuneGroupRef.current;
    if (neptuneGroup) {
      const distanceFromCenter = scratch.shipPosition.length();
      const altitudeNorm = MathUtils.clamp(
        (distanceFromCenter - PROBE_AUDIO_MIN_RADIUS) /
          PROBE_AUDIO_RADIUS_SPAN,
        0,
        1,
      );
      const magneticFlux = computeMagneticFluxAtProbe(
        scratch.shipPosition,
        neptuneGroup,
        NEPTUNE_RADIUS_WORLD,
      );
      neptuneAudio.updateEnvironment(altitudeNorm, magneticFlux);
    }
  });

  return (
    <group>
      <mesh
        geometry={trajectoryGeometry}
        material={trajectoryMaterial.material}
        visible={!voyagerOpticalView}
        renderOrder={2}
        frustumCulled={false}
      />

      <group visible={!voyagerOpticalView}>
        {VOYAGER_MILESTONES.map((milestone, index) => {
          const position = milestonePositions[index];
          return (
            <group
              key={milestone.id}
              position={[position.x, position.y, position.z]}
            >
              <mesh
                ref={(node) => {
                  markerMeshRefs.current[index] = node;
                }}
                geometry={markerGeometry}
                material={markerVisuals[index].material}
                onClick={(event) => {
                  event.stopPropagation();
                  jumpToMilestone(milestone.id);
                  neptuneAudio.playUiClick("select");
                }}
                onPointerOver={(event) => {
                  event.stopPropagation();
                  hoveredMilestoneRef.current = milestone.id;
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => {
                  hoveredMilestoneRef.current = null;
                  document.body.style.cursor = "";
                }}
              />
              {!voyagerOpticalView ? (
                <Html
                  center
                  distanceFactor={16}
                  position={[0, 0.85, 0]}
                  style={{ pointerEvents: "none" }}
                >
                  <div className="voyager-milestone-pill">
                    <span>
                      {formatVoyagerMilestoneTime(milestone.utc)}
                    </span>
                    <strong>{milestone.title}</strong>
                  </div>
                </Html>
              ) : null}
            </group>
          );
        })}
      </group>

      <group
        ref={shipGroupRef}
        visible={!voyagerOpticalView}
      >
        <Suspense fallback={null}>
          <VoyagerGLBModel />
        </Suspense>
        <object3D
          ref={instrumentMountRef}
          position={[0, 0.18, 1.9]}
        />
      </group>
    </group>
  );
}
