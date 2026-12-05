import { AdditiveBlending, DoubleSide } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  abs,
  atan,
  clamp,
  exp,
  float,
  length,
  max,
  oneMinus,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from "three/tsl";

export function createDistantSunMaterial() {
  const uSunVisibility = uniform(1);
  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.depthTest = true;
  material.blending = AdditiveBlending;
  material.side = DoubleSide;

  const sunNode = Fn(() => {
    const p = uv().sub(0.5).mul(2.0);
    const r = length(p);
    const r2 = r.mul(r);
    const core = exp(r2.mul(-520.0));
    const halo = max(
      float(1.0).div(r2.mul(32.0).add(1.0)).sub(0.03),
      0.0,
    );
    const angle = atan(p.y, p.x);
    const spikes = pow(abs(sin(angle.mul(3.0))), 48.0).mul(
      exp(r2.mul(-7.0)),
    );
    const edge = oneMinus(smoothstep(0.68, 1.0, r));
    const glow = core
      .mul(vec3(8.5, 8.2, 7.6))
      .add(halo.mul(vec3(1.8, 1.25, 0.7)))
      .add(spikes.mul(vec3(3.2, 2.9, 2.4)))
      .mul(edge);
    return vec4(glow, clamp(uSunVisibility, 0.0, 1.0));
  })();

  material.colorNode = sunNode.rgb;
  material.opacityNode = sunNode.a;

  return {
    material,
    uSunVisibility,
  };
}
