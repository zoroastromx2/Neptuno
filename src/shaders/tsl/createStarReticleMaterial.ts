import { AdditiveBlending, Color, DoubleSide, Vector3 } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  abs,
  atan,
  clamp,
  cos,
  float,
  length,
  max,
  mix,
  oneMinus,
  positionLocal,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
  vec4,
} from "three/tsl";

const RETICLE_SIZE = 300.0;

export function createStarReticleMaterial(accentHex: string) {
  const accent = new Color(accentHex);
  const uGuideOpacity = uniform(0);
  const uFovScale = uniform(1);
  const uIsActiveLock = uniform(0);
  const uIsOcculted = uniform(0);
  const uReticlePhase = uniform(0);
  const uReticleColor = uniform(
    new Vector3(accent.r, accent.g, accent.b),
  );

  const material = new MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.depthTest = true;
  material.blending = AdditiveBlending;
  material.side = DoubleSide;

  material.positionNode = vec3(
    positionLocal.x,
    positionLocal.y,
    0,
  )
    .mul(RETICLE_SIZE)
    .mul(uFovScale);

  const reticleNode = Fn(() => {
    const p = uv().sub(0.5).mul(2.0);
    const r = length(p);
    const angle = atan(p.y, p.x);

    const ring = oneMinus(
      smoothstep(0.012, 0.035, abs(r.sub(0.72))),
    );
    const axis = max(abs(cos(angle)), abs(sin(angle)));
    const ticks = smoothstep(0.998, 0.9999, axis)
      .mul(smoothstep(0.35, 0.37, r))
      .mul(oneMinus(smoothstep(0.93, 0.95, r)));

    const cosPhase = cos(uReticlePhase);
    const sinPhase = sin(uReticlePhase);
    const rotatedX = p.x.mul(cosPhase).sub(p.y.mul(sinPhase));
    const rotatedY = p.x.mul(sinPhase).add(p.y.mul(cosPhase));
    const squareRadius = max(abs(rotatedX), abs(rotatedY));
    const bracketRing = oneMinus(
      smoothstep(0.006, 0.022, abs(squareRadius.sub(0.86))),
    );
    const bracketDashes = smoothstep(
      0.1,
      0.45,
      abs(sin(angle.mul(4.0).add(uReticlePhase.mul(3.0)))),
    );
    const bracket = bracketRing
      .mul(bracketDashes)
      .mul(uIsActiveLock);

    const profile = clamp(
      ring
        .add(ticks.mul(0.85))
        .add(bracket.mul(0.55)),
      0.0,
      1.0,
    );
    const activeColor = mix(
      uReticleColor,
      vec3(1.0),
      uIsActiveLock.mul(0.15),
    );
    const color = mix(
      activeColor,
      vec3(0.38, 0.12, 0.14),
      uIsOcculted,
    );
    const alpha = profile
      .mul(uGuideOpacity)
      .mul(mix(float(1.0), float(0.35), uIsOcculted));
    return vec4(color, alpha);
  })();

  material.colorNode = reticleNode.rgb;
  material.opacityNode = reticleNode.a;

  return {
    material,
    uniforms: {
      uGuideOpacity,
      uFovScale,
      uIsActiveLock,
      uIsOcculted,
      uReticlePhase,
    },
  };
}
