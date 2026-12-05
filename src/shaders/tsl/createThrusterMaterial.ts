import { AdditiveBlending, DoubleSide } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  clamp,
  float,
  mix,
  uniform,
  vec3,
} from "three/tsl";

export function createThrusterMaterial() {
  const uIntensity = uniform(0.03);
  const material = new MeshBasicNodeMaterial();

  material.colorNode = mix(
    vec3(0.06, 0.34, 1.0),
    vec3(0.32, 0.82, 1.0),
    clamp(uIntensity, 0, 1),
  ).mul(float(0.28).add(uIntensity.mul(2.8)));
  material.opacityNode = clamp(uIntensity.mul(0.44).add(0.015), 0, 0.56);
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  material.blending = AdditiveBlending;

  return {
    material,
    uIntensity,
  };
}
