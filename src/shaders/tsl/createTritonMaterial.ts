import { Vector3, type Texture } from "three";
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
  normalize,
  oneMinus,
  positionLocal,
  positionWorld,
  pow,
  rotate,
  smoothstep,
  sqrt,
  step,
  texture,
  transformNormalToView,
  uniform,
  vec3,
} from "three/tsl";
import {
  NEPTUNE_AXIAL_TILT_RAD,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  SUN_DIRECTION,
} from "@/math/neptuneConstants";

export function createTritonMaterial(surfaceMap: Texture) {
  const uSunDirection = uniform(SUN_DIRECTION.clone());
  const material = new MeshStandardNodeMaterial();

  const unitPosition = positionLocal.normalize();
  const srgbSample = texture(surfaceMap).rgb;
  const texturedSurface = srgbSample.pow(vec3(2.2));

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
  const bumpStrength = float(0.06);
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
  const iceWithCap = mix(texturedSurface, polarCap, southCap.mul(0.58));

  const worldNormal = normalWorld.normalize();
  const sunFacing = dot(worldNormal, uSunDirection.normalize());
  const nightSide = oneMinus(smoothstep(-0.22, 0.1, sunFacing));
  const toNeptune = negate(positionWorld).normalize();
  const neptuneBounce = pow(max(dot(worldNormal, toNeptune), 0), 1.6);
  const blueShine = neptuneBounce
    .mul(nightSide)
    .mul(float(0.24).add(southCap.mul(0.5)));

  const localTritonPosition = rotate(
    positionWorld,
    vec3(0, 0, negate(NEPTUNE_AXIAL_TILT_RAD)),
  );
  const localSun = normalize(
    rotate(
      uSunDirection.normalize(),
      vec3(0, 0, negate(NEPTUNE_AXIAL_TILT_RAD)),
    ),
  );
  const invRadii = vec3(
    float(1).div(NEPTUNE_RADIUS_WORLD),
    float(1).div(NEPTUNE_POLAR_RADIUS_WORLD),
    float(1).div(NEPTUNE_RADIUS_WORLD),
  );
  const scaledTriton = localTritonPosition.mul(invRadii);
  const scaledSun = normalize(localSun.mul(invRadii));
  const sunProjection = dot(scaledTriton, scaledSun);
  const behindNeptune = step(0, sunProjection.negate());
  const closestNeptuneDistance = sqrt(
    max(
      dot(scaledTriton, scaledTriton).sub(
        sunProjection.mul(sunProjection),
      ),
      0,
    ),
  );
  const neptuneShadow = mix(
    float(1),
    smoothstep(
      0.975,
      1.025,
      closestNeptuneDistance,
    ),
    behindNeptune,
  );

  material.colorNode = iceWithCap.mul(neptuneShadow);
  material.roughnessNode = float(0.72)
    .sub(southCap.mul(0.14))
    .add(abs(cantaloupeCells).mul(0.04));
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
