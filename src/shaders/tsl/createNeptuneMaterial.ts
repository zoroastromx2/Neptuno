import { Vector3, type Texture } from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";
import {
  cameraPosition,
  dot,
  float,
  length,
  max,
  mix,
  normalWorld,
  oneMinus,
  positionLocal,
  positionWorld,
  pow,
  smoothstep,
  step,
  texture,
  uniform,
  vec3,
} from "three/tsl";
import {
  SUN_DIRECTION,
  TRITON_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { createNeptuneAuroraNode } from "./neptuneAuroraNode";
import { evaluateMethaneCirrus } from "./neptuneCirrusField";
import { uSimShaderTime } from "./simTimeUniform";

export function createNeptuneMaterial(
  tritonPosition: Vector3,
  surfaceMap: Texture,
) {
  const material = new MeshStandardNodeMaterial();
  const uColorMode = uniform(0);
  const uSunDirection = uniform(SUN_DIRECTION.clone());
  const uLocalSunDir = uniform(SUN_DIRECTION.clone());
  const uCirrusVisibility = uniform(1);
  const uTritonPosition = uniform(tritonPosition.clone());
  const uTritonRadius = uniform(TRITON_RADIUS_WORLD);

  const srgbSample = texture(surfaceMap).rgb;
  const surfaceSample = srgbSample.pow(vec3(2.2));
  const surfaceLuminance = dot(
    surfaceSample,
    vec3(0.2126, 0.7152, 0.0722),
  );
  const surfaceDetail = smoothstep(0.045, 0.2, surfaceLuminance);

  const calibratedColor = mix(
    vec3(0.2, 0.42, 0.55),
    vec3(0.62, 0.82, 0.93),
    surfaceDetail,
  );
  const voyagerColor = mix(
    vec3(0.035, 0.09, 0.4),
    vec3(0.3, 0.58, 1.0),
    surfaceDetail,
  );
  const planetSurface = mix(calibratedColor, voyagerColor, uColorMode);

  const viewDirection = cameraPosition.sub(positionWorld).normalize();
  const worldNormal = normalWorld.normalize();
  const facing = max(dot(worldNormal, viewDirection), 0);
  const fresnel = pow(oneMinus(facing), 3.1);
  const sunFacing = dot(worldNormal, uSunDirection.normalize());
  const rimSunlight = smoothstep(-0.24, 0.62, sunFacing);
  const cirrusSunlitMask = smoothstep(
    -0.04,
    0.28,
    sunFacing,
  );
  const limbColor = mix(
    vec3(0.025, 0.045, 0.18),
    vec3(0.23, 0.74, 1.0),
    rimSunlight,
  );
  const limbGlow = limbColor.mul(
    fresnel.mul(mix(float(0.28), float(1.45), rimSunlight)),
  );

  const { auroraEmissiveNode, uniforms: auroraUniforms } =
    createNeptuneAuroraNode(uSunDirection);

  const pUnit = positionLocal.normalize();
  const pShadow = pUnit
    .add(uLocalSunDir.normalize().mul(0.014))
    .normalize();
  const cirrusShadowDensity = evaluateMethaneCirrus(
    pShadow,
    uSimShaderTime,
  );
  const shadowAttenuation = mix(
    float(1.0),
    float(0.58),
    cirrusShadowDensity
      .mul(cirrusSunlitMask)
      .mul(uCirrusVisibility),
  );
  const shadowedSurface = planetSurface.mul(shadowAttenuation);

  const toTriton = uTritonPosition.sub(positionWorld);
  const solarAlong = dot(toTriton, uSunDirection.normalize());
  const closestTriton = length(
    toTriton.sub(uSunDirection.normalize().mul(solarAlong)),
  );
  const tritonDisc = oneMinus(
    smoothstep(
      uTritonRadius.mul(0.94),
      uTritonRadius.mul(1.06),
      closestTriton,
    ),
  ).mul(step(0.05, solarAlong));
  const transitShade = mix(
    vec3(1.0, 1.0, 1.0),
    vec3(0.028, 0.05, 0.11),
    tritonDisc.mul(0.82),
  );

  material.colorNode = mix(
    shadowedSurface,
    shadowedSurface.mul(vec3(0.19, 0.32, 0.6)),
    tritonDisc.mul(0.66),
  );
  material.emissiveNode = limbGlow
    .mul(transitShade)
    .add(auroraEmissiveNode.mul(oneMinus(tritonDisc.mul(0.8))));
  material.roughness = 0.72;
  material.metalness = 0;

  return {
    material,
    uColorMode,
    uSunDirection,
    uLocalSunDir,
    uCirrusVisibility,
    uTritonPosition,
    uTritonRadius,
    uAuroraVisibility: auroraUniforms.uAuroraVisibility,
  };
}
