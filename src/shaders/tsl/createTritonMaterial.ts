import { Vector3 } from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";
import {
  abs,
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  max,
  mix,
  mx_fractal_noise_float,
  mx_worley_noise_float,
  negate,
  normalLocal,
  normalWorld,
  oneMinus,
  positionLocal,
  positionWorld,
  pow,
  smoothstep,
  transformNormalToView,
  uniform,
  vec3,
} from "three/tsl";
import { SUN_DIRECTION } from "@/math/neptuneConstants";

export function createTritonMaterial() {
  const uSunDirection = uniform(SUN_DIRECTION.clone());
  const material = new MeshStandardNodeMaterial();

  const unitPosition = positionLocal.normalize();
  const cantaloupeCells = mx_worley_noise_float(
    positionLocal.mul(38.0),
    0.78,
    0,
  );
  const cantaloupeFractal = mx_fractal_noise_float(
    positionLocal.mul(22.0),
    4,
    2.05,
    0.5,
  )
    .mul(0.5)
    .add(0.5);
  const cantaloupeHeight = cantaloupeCells
    .mul(0.72)
    .add(cantaloupeFractal.mul(0.28));

  const baseNormal = normalLocal.normalize();
  const tangent = cross(baseNormal, vec3(0.31, 0.91, 0.27)).normalize();
  const bitangent = cross(baseNormal, tangent);
  const bumpStrength = float(0.075);
  const perturbedNormal = baseNormal
    .add(tangent.mul(dFdx(cantaloupeHeight).mul(bumpStrength)))
    .add(bitangent.mul(dFdy(cantaloupeHeight).mul(bumpStrength)))
    .normalize();

  const southCap = oneMinus(
    smoothstep(-0.55, -0.1, unitPosition.y),
  ).mul(
    smoothstep(0.28, 0.64, cantaloupeFractal.mul(0.55).add(0.4)),
  );
  const pinkNitrogen = vec3(0.9, 0.52, 0.61);
  const creamIce = vec3(0.96, 0.85, 0.73);
  const polarCap = mix(
    pinkNitrogen,
    creamIce,
    cantaloupeFractal.mul(0.45).add(0.14),
  );

  const cryoStreakNoise = mx_fractal_noise_float(
    vec3(
      unitPosition.x.mul(4.2),
      unitPosition.y.mul(19.0),
      unitPosition.z.mul(4.2),
    ),
    4,
    2.1,
    0.54,
  )
    .mul(0.5)
    .add(0.5);
  const streakMask = smoothstep(0.62, 0.86, cryoStreakNoise)
    .mul(oneMinus(southCap))
    .mul(0.78);
  const cantaloupeIce = mix(
    vec3(0.48, 0.55, 0.59),
    vec3(0.67, 0.66, 0.62),
    cantaloupeFractal,
  );
  const iceWithCap = mix(cantaloupeIce, polarCap, southCap);
  const darkenedSurface = mix(
    iceWithCap,
    vec3(0.14, 0.13, 0.16),
    streakMask,
  );

  const worldNormal = normalWorld.normalize();
  const sunFacing = dot(worldNormal, uSunDirection.normalize());
  const nightSide = oneMinus(smoothstep(-0.22, 0.1, sunFacing));
  const toNeptune = negate(positionWorld).normalize();
  const neptuneBounce = pow(max(dot(worldNormal, toNeptune), 0), 1.6);
  const blueShine = neptuneBounce
    .mul(nightSide)
    .mul(float(0.24).add(southCap.mul(0.5)));

  material.colorNode = darkenedSurface;
  material.roughnessNode = float(0.62)
    .sub(southCap.mul(0.16))
    .add(streakMask.mul(0.16))
    .add(abs(cantaloupeCells).mul(0.045));
  material.normalNode = transformNormalToView(perturbedNormal);
  material.emissiveNode = vec3(0.035, 0.15, 0.33)
    .mul(blueShine)
    .mul(0.9)
    .add(pinkNitrogen.mul(southCap).mul(0.18));
  material.metalness = 0;

  return {
    material,
    uSunDirection,
  };
}
