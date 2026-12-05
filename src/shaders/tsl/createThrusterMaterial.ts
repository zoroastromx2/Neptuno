import { AdditiveBlending, DoubleSide, Vector3 } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  float,
  uniform,
} from "three/tsl";

export function createThrusterMaterial() {
  const uIntensity = uniform(0.03);
  const uPlumeColor = uniform(
    new Vector3(0.22, 0.91, 1.0),
  );
  const material = new MeshBasicNodeMaterial();

  material.colorNode = uPlumeColor.mul(
    float(0.28).add(uIntensity.mul(2.8)),
  );
  material.opacityNode = uIntensity
    .mul(0.44)
    .add(0.015)
    .clamp(0, 0.56);
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  material.blending = AdditiveBlending;

  return {
    material,
    uIntensity,
    uPlumeColor,
  };
}
