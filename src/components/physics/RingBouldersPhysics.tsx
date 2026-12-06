"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three/webgpu";
import {
  InstancedRigidBodies,
  type ContactForcePayload,
  type InstancedRigidBodyProps,
  type RapierRigidBody,
  useBeforePhysicsStep,
} from "@react-three/rapier";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  ADAMS_ARC_ANGULAR_SPEED,
  ADAMS_RING_RADIUS_WORLD,
  NEPTUNE_AXIAL_TILT_RAD,
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { useSimStore } from "@/store/useSimStore";

// Constantes de la capa física de boulders; la fase visual de los arcos
// se gobierna por resonanceClock para mantener la resonancia 42:43.
export const NEPTUNE_EQ_RADIUS = NEPTUNE_RADIUS_WORLD;
export const ADAMS_RING_RADIUS = ADAMS_RING_RADIUS_WORLD;
export const ADAMS_ARC_OMEGA = ADAMS_ARC_ANGULAR_SPEED;
export const NEPTUNE_MU =
  ADAMS_ARC_OMEGA * ADAMS_ARC_OMEGA * Math.pow(ADAMS_RING_RADIUS, 3);
export const NEPTUNE_TILT_RAD = NEPTUNE_AXIAL_TILT_RAD;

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

// Vector reutilizable en módulo para evitar basura de memoria en cada paso físico
const _force = { x: 0, y: 0, z: 0 };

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
  const rigidBodiesRef = useRef<(RapierRigidBody | null)[] | null>(null);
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
      if (showRingBoulders) {
        body.wakeUp();
      }
    }
  }, [showRingBoulders]);

  // Semilla de posiciones orbitales y velocidades tangenciales Keplerianas en 3D
  const instances = useMemo<InstancedRigidBodyProps[]>(() => {
    const list: InstancedRigidBodyProps[] = [];
    const localPos = new THREE.Vector3();
    const localVel = new THREE.Vector3();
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

    for (let arcIndex = 0; arcIndex < ADAMS_ARCS.length; arcIndex++) {
      const arc = ADAMS_ARCS[arcIndex];
      for (let i = 0; i < arcCounts[arcIndex]; i++) {
        let placed = false;

        for (let attempt = 0; attempt < 4000 && !placed; attempt++) {
          // 1. Coordenadas polares en el plano ecuatorial local (XZ)
          const gaussAngle = (rand() + rand() - 1.0) * arc.halfWidth;
          const theta = arc.center + gaussAngle;
          const r = ADAMS_RING_RADIUS + (rand() - 0.5) * 0.42;
          const yOffset = (rand() - 0.5) * 0.14;
          const scale = 0.035 + rand() * 0.05;

          localPos.set(Math.cos(theta) * r, yOffset, Math.sin(theta) * r);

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

          // 2. Velocidad orbital tangencial exacta v = sqrt(MU / r)
          // Dirección (-sin(theta), 0, +cos(theta)) coincide con el signo +phase del shader TSL
          const orbitalSpeed = Math.sqrt(NEPTUNE_MU / r);
          localVel.set(
            -Math.sin(theta) * orbitalSpeed,
            0,
            Math.cos(theta) * orbitalSpeed,
          );

          // 3. Rotar posición y velocidad al plano inclinado 28.32° en espacio mundo
          const worldPosition = localPos
            .clone()
            .applyQuaternion(tiltQuat);
          localVel.applyQuaternion(tiltQuat);

          acceptedPositions.push(localPos.clone());
          acceptedScales.push(scale);

          list.push({
            key: `adams-ice-${arcIndex}-${i}`,
            position: [worldPosition.x, worldPosition.y, worldPosition.z],
            rotation: [
              rand() * Math.PI,
              rand() * Math.PI,
              rand() * Math.PI,
            ],
            scale: [scale, scale, scale],
            linearVelocity: [localVel.x, localVel.y, localVel.z],
            angularVelocity: [
              (rand() - 0.5) * 1.4,
              (rand() - 0.5) * 1.4,
              (rand() - 0.5) * 1.4,
            ],
            userData: { type: "adams_ice", arc: arc.name },
          });
          placed = true;
        }

        if (!placed) {
          throw new Error("Unable to place Adams Ring boulder");
        }
      }
    }

    return list;
  }, [boulderGeometry, count, tiltQuat]);

  // Gravedad central newtoniana ejecutada justo antes de cada paso del solver Rapier
  useBeforePhysicsStep(() => {
    if (!useSimStore.getState().showRingBoulders) {
      return;
    }
    const bodies = rigidBodiesRef.current;
    if (!bodies) return;

    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (!body) continue;

      const t = body.translation();
      const r2 = t.x * t.x + t.y * t.y + t.z * t.z;

      // Guarda de singularidad si un bloque cae al interior del planeta
      if (r2 < NEPTUNE_EQ_RADIUS * NEPTUNE_EQ_RADIUS * 0.9) continue;

      const invR3 = 1.0 / (r2 * Math.sqrt(r2));
      const factor = -(NEPTUNE_MU * body.mass()) * invR3;

      _force.x = t.x * factor;
      _force.y = t.y * factor;
      _force.z = t.z * factor;

      body.resetForces(false);
      body.addForce(_force, false);
    }
  });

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
      colliders="ball"
      restitution={0.35}
      friction={0.12}
      linearDamping={0.0}
      angularDamping={0.01}
      canSleep={false}
      onContactForce={handleContactForce}
    >
      <instancedMesh
        args={[boulderGeometry, boulderMaterial, count]}
        visible={showRingBoulders}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
    </InstancedRigidBodies>
  );
}
