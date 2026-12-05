import * as THREE from "three/webgpu";
import {
  float,
  mix,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  vec3,
} from "three/tsl";
import { uSimShaderTime } from "./simTimeUniform";

export interface VoyagerTrajectoryUniforms {
  uProgress: ReturnType<typeof uniform<"float">>;
}

export function createVoyagerTrajectoryMaterial() {
  const uProgress = uniform(0);

  const along = uv().x;
  const traversed = step(along, uProgress);
  const pulse = sin(along.mul(180.0).sub(uSimShaderTime.mul(6.0)))
    .mul(0.5)
    .add(0.5);
  const dashed = smoothstep(0.28, 0.72, pulse)
    .mul(0.42)
    .add(0.2);
  const upcoming = vec3(0.45, 0.65, 0.85).mul(dashed);
  const active = vec3(0.25, 0.95, 1.35);
  const color = mix(upcoming, active, traversed);

  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  material.colorNode = color;
  material.opacityNode = mix(float(0.55), float(1.0), traversed);

  return {
    material,
    uniforms: { uProgress } satisfies VoyagerTrajectoryUniforms,
  };
}
