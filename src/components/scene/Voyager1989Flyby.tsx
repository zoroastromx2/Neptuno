"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import {
  AdditiveBlending,
  DoubleSide,
  MathUtils,
  Object3D,
  OctahedronGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Group,
  type Mesh,
} from "three";
import {
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
} from "three/webgpu";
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
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const FORWARD = new Vector3(0, 0, 1);
const PROBE_AUDIO_MIN_RADIUS = NEPTUNE_RADIUS_WORLD * 1.03;
const PROBE_AUDIO_RADIUS_SPAN = NEPTUNE_RADIUS_WORLD * 1.8;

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

  const dishProfile = useMemo(
    () => [
      new Vector2(0, 0),
      new Vector2(0.18, 0.02),
      new Vector2(0.36, 0.08),
      new Vector2(0.54, 0.18),
      new Vector2(0.68, 0.3),
      new Vector2(0.78, 0.4),
    ],
    [],
  );

  const materials = useMemo(() => {
    const dish = new MeshStandardNodeMaterial({
      color: "#e8eef2",
      roughness: 0.68,
      metalness: 0.04,
      side: DoubleSide,
    });
    const gold = new MeshStandardNodeMaterial({
      color: "#f5b82e",
      roughness: 0.25,
      metalness: 0.9,
    });
    const metal = new MeshStandardNodeMaterial({
      color: "#aeb8c0",
      roughness: 0.36,
      metalness: 0.78,
    });
    const dark = new MeshStandardNodeMaterial({
      color: "#171c20",
      roughness: 0.55,
      metalness: 0.42,
    });
    const rtg = new MeshStandardNodeMaterial({
      color: "#30363b",
      roughness: 0.48,
      metalness: 0.62,
      flatShading: true,
    });
    const instrument = new MeshStandardNodeMaterial({
      color: "#0b1115",
      roughness: 0.38,
      metalness: 0.72,
    });
    return { dish, gold, metal, dark, rtg, instrument };
  }, []);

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
      for (const material of Object.values(materials)) {
        material.dispose();
      }
    };
  }, [
    markerGeometry,
    markerVisuals,
    materials,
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
      const targetScale = MathUtils.clamp(distance / 26, 0.34, 1.15);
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
        ? 1.15
        : hovered
          ? 0.78
          : 0.26 + Math.sin(state.clock.elapsedTime * 2.1 + index) * 0.07;
      const markerMesh = markerMeshRefs.current[index];
      if (markerMesh) {
        const distance = camera.position.distanceTo(
          milestonePositions[index],
        );
        markerMesh.scale.setScalar(
          MathUtils.clamp(distance / 30, 0.7, 5),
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
        <mesh
          material={materials.gold}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.34, 0.34, 0.72, 10]} />
        </mesh>

        <group
          position={[0, 0, -0.38]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <mesh material={materials.dish}>
            <latheGeometry args={[dishProfile, 64]} />
          </mesh>
        </group>
        <mesh
          material={materials.metal}
          position={[0, 0, -0.86]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.045, 0.065, 0.42, 10]} />
        </mesh>
        <mesh
          material={materials.dark}
          position={[0, 0, -1.08]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <coneGeometry args={[0.11, 0.22, 10]} />
        </mesh>

        <mesh
          material={materials.metal}
          position={[0.9, 0.12, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.022, 0.022, 1.15, 6]} />
        </mesh>
        {[-0.18, 0, 0.18].map((offset) => (
          <mesh
            key={offset}
            material={materials.rtg}
            position={[1.58, offset, 0]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.09, 0.09, 0.5, 12]} />
          </mesh>
        ))}

        <mesh
          material={materials.metal}
          position={[-1.35, 0.12, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.016, 0.016, 2.1, 5]} />
        </mesh>
        {[-0.7, -1.1, -1.5, -1.9].map((x) => (
          <mesh
            key={x}
            material={materials.metal}
            position={[x, 0.12, 0]}
          >
            <boxGeometry args={[0.035, 0.42, 0.035]} />
          </mesh>
        ))}

        <mesh
          material={materials.metal}
          position={[0.1, 0.3, 0.28]}
          rotation={[0.7, 0.4, 0.25]}
        >
          <cylinderGeometry args={[0.01, 0.01, 1.7, 5]} />
        </mesh>
        <mesh
          material={materials.metal}
          position={[-0.18, 0.18, 0.24]}
          rotation={[-0.55, -0.72, 0.4]}
        >
          <cylinderGeometry args={[0.008, 0.008, 1.45, 5]} />
        </mesh>

        <group position={[-0.52, -0.3, -0.12]}>
          <mesh
            material={materials.metal}
            position={[0, 0, -0.42]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.035, 0.035, 0.72, 8]} />
          </mesh>
          <mesh
            material={materials.instrument}
            position={[0, 0.04, -0.82]}
          >
            <boxGeometry args={[0.34, 0.26, 0.3]} />
          </mesh>
          <mesh
            material={materials.metal}
            position={[0, 0.04, -1.0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.06, 0.09, 0.22, 12]} />
          </mesh>
          <object3D
            ref={instrumentMountRef}
            position={[0, 0.04, -1.14]}
          />
        </group>

        <mesh
          material={materials.dark}
          position={[0, -0.28, 0.22]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.08, 0.12, 0.18, 10]} />
        </mesh>
      </group>
    </group>
  );
}
