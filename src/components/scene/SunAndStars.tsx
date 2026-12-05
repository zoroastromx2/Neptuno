"use client";

import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
} from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { float, uniform, vec3 } from "three/tsl";
import { SUN_POSITION } from "@/math/neptuneConstants";

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createStarGeometry(): BufferGeometry {
  const count = 2800;
  const random = seededRandom(1989);
  const positions: number[] = [];
  const colors: number[] = [];
  const cool = new Color("#8fb8ff");
  const neutral = new Color("#d7e8ff");
  const warm = new Color("#ffe2b8");

  for (let index = 0; index < count; index += 1) {
    const radius = 540 + random() * 900;
    const theta = random() * Math.PI * 2;
    const cosPhi = random() * 2 - 1;
    const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
    positions.push(
      radius * sinPhi * Math.cos(theta),
      radius * cosPhi,
      radius * sinPhi * Math.sin(theta),
    );
    const tint = random();
    const color = tint < 0.52 ? cool : tint < 0.9 ? neutral : warm;
    const intensity = 0.48 + random() * 0.52;
    colors.push(color.r * intensity, color.g * intensity, color.b * intensity);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

export function SunAndStars() {
  const starGeometry = useMemo(createStarGeometry, []);
  const sunMaterial = useMemo(() => {
    const material = new MeshBasicNodeMaterial();
    const intensity = uniform(11);
    material.colorNode = vec3(1.0, 0.8, 0.54).mul(float(intensity));
    return material;
  }, []);
  const haloMaterial = useMemo(() => {
    const material = new MeshBasicNodeMaterial();
    material.colorNode = vec3(0.8, 0.44, 0.18).mul(2.1);
    material.opacityNode = float(0.1);
    material.transparent = true;
    material.depthWrite = false;
    material.blending = AdditiveBlending;
    return material;
  }, []);

  const sunPosition = useMemo<[number, number, number]>(
    () => [SUN_POSITION.x, SUN_POSITION.y, SUN_POSITION.z],
    [],
  );

  useEffect(() => {
    return () => {
      starGeometry.dispose();
      sunMaterial.dispose();
      haloMaterial.dispose();
    };
  }, [haloMaterial, starGeometry, sunMaterial]);

  return (
    <>
      <points geometry={starGeometry} frustumCulled={false}>
        <pointsMaterial
          vertexColors
          size={0.8}
          sizeAttenuation
          transparent
          opacity={0.9}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      <group position={sunPosition}>
        <mesh material={sunMaterial}>
          <sphereGeometry args={[7.5, 32, 32]} />
        </mesh>
        <mesh material={haloMaterial} scale={2.8}>
          <sphereGeometry args={[7.5, 32, 32]} />
        </mesh>
      </group>
    </>
  );
}
