"use client";

import {
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Vector3, type Mesh } from "three";
import { createThrusterMaterial } from "@/shaders/tsl/createThrusterMaterial";

const THRUSTER_POSITIONS = [
  [-0.27, 0.2, 0.5],
  [0.27, 0.2, 0.5],
  [-0.27, -0.2, 0.5],
  [0.27, -0.2, 0.5],
] as const;
const PLUME_MANUAL_COLOR = new Vector3(0.22, 0.91, 1.0);
const PLUME_SAS_COLOR = new Vector3(0.98, 0.75, 0.18);

interface ReconProbeModelProps {
  thrustLevelRef: MutableRefObject<number>;
  sasFiringRef: MutableRefObject<boolean>;
}

export function ReconProbeModel({
  thrustLevelRef,
  sasFiringRef,
}: ReconProbeModelProps) {
  const plumeRefs = useRef<(Mesh | null)[]>([]);
  const smoothedThrust = useRef(0.03);
  const thrustMaterial = useMemo(() => createThrusterMaterial(), []);
  const { material, uIntensity, uPlumeColor } = thrustMaterial;

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_, delta) => {
    const target = Math.min(1, Math.max(0, thrustLevelRef.current));
    smoothedThrust.current +=
      (target - smoothedThrust.current) * (1 - Math.exp(-delta * 14));
    uIntensity.value = smoothedThrust.current;
    uPlumeColor.value.lerp(
      sasFiringRef.current
        ? PLUME_SAS_COLOR
        : PLUME_MANUAL_COLOR,
      1 - Math.exp(-delta * 12),
    );
    for (let index = 0; index < plumeRefs.current.length; index += 1) {
      const plume = plumeRefs.current[index];
      if (!plume) {
        continue;
      }
      plume.scale.set(1, 0.55 + smoothedThrust.current * 2.5, 1);
    }
  });

  return (
    <group>
      <mesh>
        <boxGeometry args={[0.72, 0.48, 0.88]} />
        <meshStandardMaterial
          color="#b78a3d"
          metalness={0.72}
          roughness={0.37}
          emissive="#3b2608"
          emissiveIntensity={0.8}
        />
      </mesh>

      <mesh position={[0, 0.255, 0]}>
        <boxGeometry args={[0.76, 0.035, 0.52]} />
        <meshStandardMaterial
          color="#e9d49b"
          metalness={0.82}
          roughness={0.24}
          emissive="#34260c"
          emissiveIntensity={0.55}
        />
      </mesh>
      <mesh position={[0, -0.255, 0]}>
        <boxGeometry args={[0.76, 0.035, 0.52]} />
        <meshStandardMaterial
          color="#6e5429"
          metalness={0.65}
          roughness={0.42}
          emissive="#1d1305"
          emissiveIntensity={0.6}
        />
      </mesh>

      <mesh position={[0, 0.04, -0.67]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.04, 0.32, 12]} />
        <meshStandardMaterial
          color="#b8c2c9"
          metalness={0.88}
          roughness={0.22}
        />
      </mesh>
      <mesh
        position={[0, 0.04, -0.83]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1, 0.38, 1]}
      >
        <sphereGeometry args={[0.42, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.38]} />
        <meshStandardMaterial
          color="#dce8ed"
          metalness={0.42}
          roughness={0.3}
          side={DoubleSide}
          emissive="#182b35"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh position={[0, 0.04, -1.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.22, 10]} />
        <meshStandardMaterial
          color="#c8d0d4"
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

      <mesh position={[-0.66, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.56, 8]} />
        <meshStandardMaterial
          color="#8c969d"
          metalness={0.82}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[-0.93, -0.02, 0]}>
        <boxGeometry args={[0.28, 0.22, 0.22]} />
        <meshStandardMaterial
          color="#333a3e"
          metalness={0.68}
          roughness={0.46}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[-0.93, 0.13 * side, 0]}
          rotation={[0, 0, 0.24 * side]}
        >
          <boxGeometry args={[0.32, 0.012, 0.32]} />
          <meshStandardMaterial
            color="#161b1e"
            metalness={0.58}
            roughness={0.52}
          />
        </mesh>
      ))}

      <mesh position={[0.6, 0.18, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, 0.8, 8]} />
        <meshStandardMaterial
          color="#a7b0b6"
          metalness={0.86}
          roughness={0.26}
        />
      </mesh>
      <mesh position={[0.99, 0.18, 0]} rotation={[0, 0, 0.1]}>
        <cylinderGeometry args={[0.18, 0.18, 0.014, 24]} />
        <meshStandardMaterial
          color="#d7e4e9"
          metalness={0.54}
          roughness={0.31}
          side={DoubleSide}
          emissive="#172a33"
          emissiveIntensity={0.3}
        />
      </mesh>

      <mesh position={[0, -0.43, 0.1]}>
        <sphereGeometry args={[0.035, 12, 12]} />
        <meshBasicMaterial color="#56e9ff" toneMapped={false} />
      </mesh>

      {THRUSTER_POSITIONS.map((position, index) => (
        <group key={index} position={position}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.085, 0.2, 14, 1, true]} />
            <meshStandardMaterial
              color="#1f2528"
              metalness={0.8}
              roughness={0.3}
              side={DoubleSide}
            />
          </mesh>
          <mesh
            ref={(node) => {
              plumeRefs.current[index] = node;
            }}
            position={[0, 0, 0.18]}
            rotation={[Math.PI / 2, 0, 0]}
            material={material}
          >
            <coneGeometry args={[0.12, 0.44, 18, 1, true]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
