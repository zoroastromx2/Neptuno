import { FrontSide, Vector3 } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  abs,
  cameraPosition,
  dot,
  float,
  length,
  mix,
  normalWorld,
  oneMinus,
  positionLocal,
  positionWorld,
  pow,
  smoothstep,
  step,
  uniform,
  vec3,
  vec4,
} from "three/tsl";
import {
  SUN_DIRECTION,
  TRITON_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { uSimShaderTime } from "./simTimeUniform";
import { evaluateMethaneCirrus } from "./neptuneCirrusField";

export interface NeptuneCirrusUniforms {
  uSunDirection: ReturnType<typeof uniform<"vec3">>;
  uSimShaderTime: typeof uSimShaderTime;
  uCirrusVisibility: ReturnType<typeof uniform<"float">>;
  uColorMode: ReturnType<typeof uniform<"float">>;
  uTritonPos: ReturnType<typeof uniform<"vec3">>;
  uTritonRadius: ReturnType<typeof uniform<"float">>;
}

export function createNeptuneCirrusMaterial(
  tritonPosition: Vector3,
) {
  const uSunDirection = uniform(SUN_DIRECTION.clone());
  const uCirrusVisibility = uniform(1);
  const uColorMode = uniform(0);
  const uTritonPos = uniform(tritonPosition.clone());
  const uTritonRadius = uniform(TRITON_RADIUS_WORLD);

  const cirrusRgba = Fn(() => {
    const pUnit = positionLocal.normalize();
    const density = evaluateMethaneCirrus(
      pUnit,
      uSimShaderTime,
    );

    const worldNormal = normalWorld.normalize();
    const sunDirection = uSunDirection.normalize();
    const ndl = dot(worldNormal, sunDirection);
    const sunLit = smoothstep(-0.14, 0.24, ndl);

    const twilightMix = smoothstep(-0.02, 0.55, sunLit);
    const noonMix = smoothstep(0.55, 0.98, sunLit);
    const nightColor = vec3(0.015, 0.018, 0.024);
    const twilightColor = vec3(0.55, 0.78, 0.96);
    const noonColor = vec3(0.95, 0.98, 1.02);
    const iceColor = mix(
      nightColor,
      mix(twilightColor, noonColor, noonMix),
      twilightMix,
    );

    const viewDirection = cameraPosition.sub(positionWorld).normalize();
    const rim = pow(
      oneMinus(abs(dot(worldNormal, viewDirection))),
      2.5,
    );
    const rimSheen = rim.mul(sunLit).mul(0.05);
    const voyagerContrast = float(1.0).add(
      uColorMode.mul(0.04),
    );

    const toTriton = uTritonPos.sub(positionWorld);
    const alongSun = dot(toTriton, sunDirection);
    const closestTriton = length(
      toTriton.sub(sunDirection.mul(alongSun)),
    );
    const tritonEclipse = oneMinus(
      smoothstep(
        uTritonRadius.mul(0.96),
        uTritonRadius.mul(1.04),
        closestTriton,
      ),
    ).mul(step(0.05, alongSun));
    const eclipseShade = mix(
      float(1.0),
      float(0.08),
      tritonEclipse.mul(0.92),
    );

    const litColor = iceColor
      .mul(eclipseShade)
      .mul(voyagerContrast)
      .add(vec3(rimSheen));
    const alpha = density
      .mul(uCirrusVisibility)
      .mul(mix(float(0.35), float(0.92), sunLit))
      .clamp(0.0, 0.94);

    return vec4(litColor, alpha);
  })();

  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: FrontSide,
  });
  material.colorNode = cirrusRgba.rgb;
  material.opacityNode = cirrusRgba.a;

  return {
    material,
    uniforms: {
      uSunDirection,
      uSimShaderTime,
      uCirrusVisibility,
      uColorMode,
      uTritonPos,
      uTritonRadius,
    } satisfies NeptuneCirrusUniforms,
  };
}
