"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import {
  InstancedRigidBodies,
  useRapier,
  type ContactForcePayload,
  type InstancedRigidBodyProps,
  type RapierRigidBody,
} from "@react-three/rapier";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  ADAMS_RING_RADIUS_WORLD,
  NEPTUNE_GROUP_QUATERNION,
} from "@/math/neptuneConstants";
import {
  computeArcPhaseRad,
  resonanceClock,
} from "@/math/resonanceClock";
import {
  J2000_EPOCH_MS,
  MS_PER_DAY,
  simClock,
} from "@/math/simClock";
import { useSimStore } from "@/store/useSimStore";

interface RingBouldersPhysicsProps {
  count?: number;
  /** Cuaternión de inclinación axial de Neptuno (debe coincidir con neptuneGroup) */
  axialTiltQuaternion?: THREE.Quaternion;
}

// Distribución angular de los 4 arcos del Anillo Adams (en radianes)
const ADAMS_ARCS = [
  { name: "Fraternite", center: 0.0, halfWidth: 0.09, share: 0.4 },
  { name: "Egalite", center: 0.24, halfWidth: 0.045, share: 0.26 },
  { name: "Liberte", center: 0.41, halfWidth: 0.034, share: 0.2 },
  { name: "Courage", center: 0.57, halfWidth: 0.018, share: 0.14 },
] as const;

interface BoulderOrbit {
  angleOffset: number;
  radius: number;
  height: number;
  scale: number;
  baseQuaternion: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  spinRate: number;
}

/**
 * Crea una geometría facetada irregular de hielo espacial en CPU una sola vez.
 */
function createJaggedIceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Perturbación determinista trigonométrica para aristas de hielo rotas
    const n =
      Math.sin(v.x * 4.3 + v.y * 2.7) * 0.18 +
      Math.cos(v.z * 5.1 - v.x * 3.4) * 0.14;
    v.multiplyScalar(1.0 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function RingBouldersPhysics({
  count = 180,
  axialTiltQuaternion,
}: RingBouldersPhysicsProps) {
  const { isPaused } = useRapier();
  const rigidBodiesRef = useRef<(RapierRigidBody | null)[] | null>(null);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const showRingBoulders = useSimStore(
    (state) => state.showRingBoulders,
  );

  const tiltQuat = useMemo(
    () => axialTiltQuaternion ?? NEPTUNE_GROUP_QUATERNION,
    [axialTiltQuaternion],
  );

  // Geometría y material WebGPU/TSL-ready para hielo sucio silicato
  const boulderGeometry = useMemo(() => createJaggedIceGeometry(), []);
  const boulderMaterial = useMemo(
    () =>
      new THREE.MeshStandardNodeMaterial({
        color: new THREE.Color("#9ab0c4"),
        roughness: 0.72,
        metalness: 0.08,
        flatShading: true,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      boulderGeometry.dispose();
      boulderMaterial.dispose();
    };
  }, [boulderGeometry, boulderMaterial]);

  useEffect(() => {
    const bodies = rigidBodiesRef.current;
    if (!bodies) {
      return;
    }
    for (let index = 0; index < bodies.length; index += 1) {
      const body = bodies[index];
      if (!body) {
        continue;
      }
      body.setEnabled(showRingBoulders);
    }
  }, [showRingBoulders]);

  const { instances, orbits } = useMemo(() => {
    const list: InstancedRigidBodyProps[] = [];
    const orbitList: BoulderOrbit[] = [];
    const localPos = new THREE.Vector3();
    const acceptedPositions: THREE.Vector3[] = [];
    const acceptedScales: number[] = [];
    const colliderRadius = boulderGeometry.boundingSphere?.radius ?? 1.0;
    const arcCounts = ADAMS_ARCS.map((arc) =>
      Math.floor(arc.share * count),
    );
    arcCounts[0] +=
      count - arcCounts.reduce((sum, value) => sum + value, 0);

    // Generador pseudoaleatorio determinista (evita discrepancias entre renders)
    let seed = 19890825; // Fecha del sobrevuelo de Voyager 2
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const initialPhase = computeArcPhaseRad(
      (Date.now() - J2000_EPOCH_MS) / MS_PER_DAY,
    );

    for (let arcIndex = 0; arcIndex < ADAMS_ARCS.length; arcIndex++) {
      const arc = ADAMS_ARCS[arcIndex];
      for (let i = 0; i < arcCounts[arcIndex]; i++) {
        let placed = false;

        for (let attempt = 0; attempt < 4000 && !placed; attempt++) {
          // 1. Coordenadas polares en el plano ecuatorial local (XZ)
          const gaussAngle = (rand() + rand() - 1.0) * arc.halfWidth;
          const angleOffset = arc.center + gaussAngle;
          const r = ADAMS_RING_RADIUS_WORLD + (rand() - 0.5) * 0.42;
          const yOffset = (rand() - 0.5) * 0.14;
          const scale = 0.035 + rand() * 0.05;

          localPos.set(
            Math.cos(initialPhase + angleOffset) * r,
            yOffset,
            Math.sin(initialPhase + angleOffset) * r,
          );

          const separated = acceptedPositions.every(
            (position, acceptedIndex) =>
              localPos.distanceTo(position) >
              (scale + acceptedScales[acceptedIndex]) *
                colliderRadius *
                1.05,
          );
          if (!separated) {
            continue;
          }

          const rotation: [number, number, number] = [
            rand() * Math.PI,
            rand() * Math.PI,
            rand() * Math.PI,
          ];
          const angularVelocity: [number, number, number] = [
            (rand() - 0.5) * 1.4,
            (rand() - 0.5) * 1.4,
            (rand() - 0.5) * 1.4,
          ];
          const worldPosition = localPos
            .clone()
            .applyQuaternion(tiltQuat);
          const spinAxis = new THREE.Vector3(...angularVelocity);
          const spinRate = spinAxis.length();
          if (spinRate > 0) {
            spinAxis.normalize();
          } else {
            spinAxis.set(0, 1, 0);
          }

          acceptedPositions.push(localPos.clone());
          acceptedScales.push(scale);

          list.push({
            key: `adams-ice-${arcIndex}-${i}`,
            position: [
              worldPosition.x,
              worldPosition.y,
              worldPosition.z,
            ],
            rotation,
            scale: [scale, scale, scale],
            userData: { type: "adams_ice", arc: arc.name },
          });
          orbitList.push({
            angleOffset,
            radius: r,
            height: yOffset,
            scale,
            baseQuaternion: new THREE.Quaternion().setFromEuler(
              new THREE.Euler(...rotation),
            ),
            spinAxis,
            spinRate,
          });
          placed = true;
        }

        if (!placed) {
          throw new Error("Unable to place Adams Ring boulder");
        }
      }
    }

    return { instances: list, orbits: orbitList };
  }, [boulderGeometry, count, tiltQuat]);

  const scratch = useMemo(
    () => ({
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      spinQuaternion: new THREE.Quaternion(),
      scale: new THREE.Vector3(),
      matrix: new THREE.Matrix4(),
    }),
    [],
  );

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }
    const bodies = rigidBodiesRef.current;
    const time = simClock.shaderTimeSec;
    const phase = resonanceClock.arcPhaseRad;

    for (let index = 0; index < orbits.length; index += 1) {
      const orbit = orbits[index];
      const theta = phase + orbit.angleOffset;
      scratch.position
        .set(
          Math.cos(theta) * orbit.radius,
          orbit.height,
          Math.sin(theta) * orbit.radius,
        )
        .applyQuaternion(tiltQuat);
      scratch.spinQuaternion.setFromAxisAngle(
        orbit.spinAxis,
        orbit.spinRate * time,
      );
      scratch.quaternion
        .copy(orbit.baseQuaternion)
        .multiply(scratch.spinQuaternion);
      scratch.scale.setScalar(orbit.scale);
      scratch.matrix.compose(
        scratch.position,
        scratch.quaternion,
        scratch.scale,
      );
      mesh.setMatrixAt(index, scratch.matrix);

      const body = bodies?.[index];
      if (body) {
        if (isPaused || !showRingBoulders) {
          body.setTranslation(scratch.position, true);
          body.setRotation(scratch.quaternion, true);
        }
        body.setNextKinematicTranslation(scratch.position);
        body.setNextKinematicRotation(scratch.quaternion);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, -5);

  const handleContactForce = (payload: ContactForcePayload) => {
    // Prioriza el audio cuando la sonda impacta los bloques (o choques fuertes entre hielo)
    const otherType = (
      payload.other.rigidBodyObject?.userData as
        | { type?: string }
        | undefined
    )?.type;
    const impulse = Number.isFinite(payload.totalForceMagnitude)
      ? Math.max(0, Math.min(payload.totalForceMagnitude, 600))
      : 0;

    if (otherType === "recon_probe") {
      neptuneAudio.triggerIceImpact(Math.max(impulse, 1.5));
    } else if (impulse > 1.2) {
      neptuneAudio.triggerIceImpact(impulse * 0.45);
    }
  };

  return (
    <InstancedRigidBodies
      ref={rigidBodiesRef}
      instances={instances}
      type="kinematicPosition"
      colliders="ball"
      restitution={0.35}
      friction={0.12}
      onContactForce={handleContactForce}
    >
      <instancedMesh
        ref={meshRef}
        args={[boulderGeometry, boulderMaterial, count]}
        visible={showRingBoulders}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
    </InstancedRigidBodies>
  );
}
