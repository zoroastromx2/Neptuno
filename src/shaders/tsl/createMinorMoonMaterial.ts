import { MeshStandardNodeMaterial } from "three/webgpu";
import {
  dot,
  float,
  instanceColor,
  max,
  mix,
  mx_fractal_noise_float,
  negate,
  normalWorld,
  normalize,
  oneMinus,
  positionLocal,
  positionWorld,
  pow,
  rotate,
  smoothstep,
  sqrt,
  step,
  uniform,
  vec3,
} from "three/tsl";
import {
  NEPTUNE_AXIAL_TILT_RAD,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  SUN_DIRECTION,
} from "@/math/neptuneConstants";

export function createMinorMoonMaterial() {
  const uSunDirection = uniform(SUN_DIRECTION.clone());
  const uNeptuneTilt = uniform(NEPTUNE_AXIAL_TILT_RAD);
  const material = new MeshStandardNodeMaterial();

  const sediment = mx_fractal_noise_float(
    positionLocal.mul(3.5),
    4,
    2.05,
    0.52,
  )
    .mul(0.5)
    .add(0.5);
  const microRock = mx_fractal_noise_float(
    positionLocal.mul(9.0),
    3,
    2.2,
    0.55,
  )
    .mul(0.5)
    .add(0.5);
  const craterMask = smoothstep(
    0.38,
    0.76,
    sediment.mul(0.7).add(microRock.mul(0.3)),
  );

  const tintLuma = dot(instanceColor, vec3(0.299, 0.587, 0.114));
  const rockTone = mix(
    vec3(0.19, 0.21, 0.23),
    vec3(0.61, 0.58, 0.52),
    sediment,
  );
  const craterTone = mix(
    rockTone,
    rockTone.mul(0.58),
    craterMask.mul(0.72),
  );
  const tintedRock = craterTone.mul(
    mix(float(0.82), float(1.08), tintLuma),
  );

  const localPosition = rotate(
    positionWorld,
    vec3(0, 0, negate(uNeptuneTilt)),
  );
  const localSun = normalize(
    rotate(
      uSunDirection.normalize(),
      vec3(0, 0, negate(uNeptuneTilt)),
    ),
  );
  const invRadii = vec3(
    float(1).div(NEPTUNE_RADIUS_WORLD),
    float(1).div(NEPTUNE_POLAR_RADIUS_WORLD),
    float(1).div(NEPTUNE_RADIUS_WORLD),
  );
  const scaledPosition = localPosition.mul(invRadii);
  const scaledSun = normalize(localSun.mul(invRadii));
  const sunProjection = dot(scaledPosition, scaledSun);
  const behindPlanet = step(0, sunProjection.negate());
  const closestDistance = sqrt(
    max(
      dot(scaledPosition, scaledPosition).sub(
        sunProjection.mul(sunProjection),
      ),
      0,
    ),
  );
  const shadowFactor = mix(
    float(1),
    smoothstep(0.975, 1.025, closestDistance),
    behindPlanet,
  );

  const sphereNormal = normalize(normalWorld);
  const toNeptune = normalize(negate(positionWorld));
  const innerMoonMask = oneMinus(
    smoothstep(45, 80, positionWorld.length()),
  );
  const neptuneFacing = pow(max(dot(sphereNormal, toNeptune), 0), 1.7);
  const nightSide = oneMinus(
    smoothstep(-0.25, 0.18, dot(sphereNormal, uSunDirection)),
  );
  const blueShine = neptuneFacing
    .mul(nightSide)
    .mul(innerMoonMask)
    .mul(shadowFactor)
    .mul(0.24);

  material.colorNode = tintedRock.mul(shadowFactor);
  material.roughnessNode = float(0.78).add(
    smoothstep(0.2, 0.82, microRock).mul(0.17),
  );
  material.emissiveNode = vec3(0.16, 0.34, 0.62).mul(blueShine);
  material.metalness = 0;

  return {
    material,
    uSunDirection,
  };
}
