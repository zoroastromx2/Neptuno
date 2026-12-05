import { AdditiveBlending, DoubleSide } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  abs,
  atan,
  attribute,
  clamp,
  cos,
  cross,
  exp,
  length,
  max,
  mix,
  oneMinus,
  positionLocal,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from "three/tsl";

export function createSpectralStarMaterial(shellRadius: number) {
  const uSkyExposure = uniform(1);
  const uFovScale = uniform(1);
  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.depthTest = true;
  material.blending = AdditiveBlending;
  material.side = DoubleSide;

  const starDir = attribute("aStarDir", "vec3").normalize();
  const starColor = attribute("aStarColor", "vec3");
  const starSize = attribute("aStarSize", "float");
  const starBrightness = attribute("aStarBrightness", "float");

  const helper = abs(starDir.y)
    .greaterThan(0.999)
    .select(vec3(1, 0, 0), vec3(0, 1, 0));
  const right = cross(helper, starDir).normalize();
  const up = cross(starDir, right).normalize();
  const billboard = right
    .mul(positionLocal.x)
    .add(up.mul(positionLocal.y))
    .mul(starSize.mul(uFovScale));

  material.positionNode = starDir.mul(shellRadius).add(billboard);

  const starNode = Fn(() => {
    const p = uv().sub(0.5).mul(2.0);
    const r = length(p);
    const r2 = r.mul(r);
    const core = exp(r2.mul(-28.0));
    const halo = exp(r2.mul(-5.5)).mul(0.45);
    const angle = atan(p.y, p.x);
    const spike = max(
      pow(abs(cos(angle)), 48.0),
      pow(abs(sin(angle)), 48.0),
    )
      .mul(exp(r2.mul(-4.0)))
      .mul(smoothstep(1.0, 1.45, starBrightness))
      .mul(0.85);
    const edge = oneMinus(smoothstep(0.72, 1.0, r));
    const profile = clamp(
      core.add(halo).add(spike).mul(edge),
      0.0,
      1.0,
    );
    const whiteCore = mix(starColor, vec3(1.0), core.mul(0.7));
    const hdr = whiteCore.mul(starBrightness).mul(uSkyExposure);
    return vec4(hdr, profile);
  })();

  material.colorNode = starNode.rgb;
  material.opacityNode = starNode.a;

  return {
    material,
    uniforms: { uSkyExposure, uFovScale },
  };
}
