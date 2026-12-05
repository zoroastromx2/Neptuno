import { Vector3 } from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";
import {
  asin,
  atan,
  cameraPosition,
  clamp,
  cos,
  dot,
  float,
  length,
  max,
  mix,
  mx_fractal_noise_float,
  normalWorld,
  oneMinus,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from "three/tsl";
import { TRITON_RADIUS_WORLD } from "@/math/neptuneConstants";
import { createNeptuneAuroraNode } from "./neptuneAuroraNode";
import { uSimShaderTime } from "./simTimeUniform";

export function createNeptuneMaterial(tritonPosition: Vector3) {
  const material = new MeshStandardNodeMaterial();
  const uColorMode = uniform(0);
  const uSunDirection = uniform(new Vector3(1, 0.16, 0.42).normalize());
  const uTritonPosition = uniform(tritonPosition.clone());
  const uTritonRadius = uniform(TRITON_RADIUS_WORLD);

  const spherePoint = positionLocal.normalize();
  const latitude = asin(clamp(spherePoint.y, -1, 1));
  const longitude = atan(spherePoint.z, spherePoint.x);

  const flowNoise = mx_fractal_noise_float(
    vec3(
      spherePoint.x.mul(3.1),
      spherePoint.y.mul(8.4),
      spherePoint.z.mul(3.1).add(uSimShaderTime.mul(0.026)),
    ),
    4,
    2.0,
    0.5,
  )
    .mul(0.5)
    .add(0.5);

  const shear = mx_fractal_noise_float(
    vec3(
      spherePoint.x.mul(2.2).add(uSimShaderTime.mul(0.012)),
      spherePoint.y.mul(18.0),
      spherePoint.z.mul(2.2),
    ),
    3,
    2.1,
    0.52,
  )
    .mul(0.5)
    .add(0.5);

  const zonalJets = sin(latitude.mul(24.0).add(flowNoise.mul(2.4)))
    .mul(0.5)
    .add(0.5);
  const secondJet = sin(
    latitude
      .mul(47.0)
      .sub(shear.mul(5.0))
      .add(uSimShaderTime.mul(0.018)),
  )
    .mul(0.5)
    .add(0.5);

  const wispNoise = mx_fractal_noise_float(
    vec3(
      spherePoint.x.mul(11.0),
      spherePoint.y.mul(38.0).add(uSimShaderTime.mul(0.04)),
      spherePoint.z.mul(11.0),
    ),
    4,
    2.05,
    0.5,
  )
    .mul(0.5)
    .add(0.5);
  const cirrusVeil = smoothstep(0.55, 0.84, wispNoise)
    .mul(smoothstep(0.18, 0.82, secondJet))
    .mul(0.15);

  const trueColor = vec3(0.45, 0.72, 0.86);
  const voyagerColor = vec3(0.11, 0.28, 0.78);
  const calibratedBase = mix(trueColor, voyagerColor, uColorMode);

  const bandContrast = mix(float(0.78), float(1.1), uColorMode);
  const beltColor = calibratedBase.mul(bandContrast.mul(0.68));
  const zoneColor = calibratedBase.mul(1.08).add(vec3(0.03, 0.05, 0.08));
  const latitudeBlend = smoothstep(0.18, 0.86, zonalJets);
  const atmosphere = mix(beltColor, zoneColor, latitudeBlend)
    .mul(float(0.86).add(secondJet.mul(0.16)))
    .mul(float(0.94).add(flowNoise.mul(0.12)))
    .add(vec3(0.74, 0.88, 0.96).mul(cirrusVeil));

  const gdsLatitude = float(-20.0 * (Math.PI / 180));
  const gdsLongitude = float(1.5);
  const latitudeDelta = latitude.sub(gdsLatitude);
  const longitudeDelta = atan(
    sin(longitude.sub(gdsLongitude)),
    cos(longitude.sub(gdsLongitude)),
  ).mul(cos(gdsLatitude));
  const rotation = float(0.32);
  const rotatedLongitude = longitudeDelta
    .mul(cos(rotation))
    .add(latitudeDelta.mul(sin(rotation)));
  const rotatedLatitude = latitudeDelta
    .mul(cos(rotation))
    .sub(longitudeDelta.mul(sin(rotation)));
  const vortexRadius = length(
    vec3(rotatedLongitude.div(0.45), rotatedLatitude.div(0.155), 0),
  );
  const vortexCore = oneMinus(smoothstep(0.34, 0.94, vortexRadius));
  const vortexRim = smoothstep(0.68, 0.92, vortexRadius).mul(
    oneMinus(smoothstep(1.0, 1.14, vortexRadius)),
  );

  const gdsNoise = mx_fractal_noise_float(
    vec3(
      rotatedLongitude.mul(18.0),
      rotatedLatitude.mul(24.0),
      uSimShaderTime.mul(0.04),
    ),
    4,
    2.15,
    0.52,
  )
    .mul(0.5)
    .add(0.5);
  const cloudRim = smoothstep(0.34, 0.7, gdsNoise).mul(vortexRim);
  const gdsShadowRadius = length(
    vec3(
      rotatedLongitude.add(0.065).div(0.5),
      rotatedLatitude.add(0.028).div(0.2),
      0,
    ),
  );
  const gdsDropShadow = oneMinus(
    smoothstep(0.44, 1.14, gdsShadowRadius),
  ).mul(0.3);

  const scooterLatitude = float(-31.0 * (Math.PI / 180));
  const scooterLongitude = float(2.12);
  const scooterLatitudeDelta = latitude.sub(scooterLatitude);
  const scooterLongitudeDelta = atan(
    sin(longitude.sub(scooterLongitude)),
    cos(longitude.sub(scooterLongitude)),
  ).mul(cos(scooterLatitude));
  const scooterRadius = length(
    vec3(
      scooterLongitudeDelta.div(0.3),
      scooterLatitudeDelta.div(0.085),
      0,
    ),
  );
  const scooterCloud = oneMinus(smoothstep(0.6, 1.25, scooterRadius)).mul(
    smoothstep(0.32, 0.68, gdsNoise),
  );

  const darkVortex = mix(
    atmosphere,
    mix(vec3(0.003, 0.013, 0.052), vec3(0.002, 0.005, 0.026), uColorMode),
    vortexCore.mul(0.94),
  );
  const withDropShadow = darkVortex.mul(oneMinus(gdsDropShadow));
  const methaneCloud = vec3(0.72, 0.86, 0.94);
  const vaporized = mix(
    withDropShadow,
    methaneCloud,
    cloudRim.mul(0.64).add(scooterCloud.mul(0.42)),
  );

  const viewDirection = cameraPosition.sub(positionWorld).normalize();
  const worldNormal = normalWorld.normalize();
  const facing = max(dot(worldNormal, viewDirection), 0);
  const fresnel = pow(oneMinus(facing), 3.1);
  const sunFacing = dot(worldNormal, uSunDirection.normalize());
  const rimSunlight = smoothstep(-0.24, 0.62, sunFacing);
  const limbColor = mix(
    vec3(0.025, 0.045, 0.18),
    vec3(0.23, 0.74, 1.0),
    rimSunlight,
  );
  const limbGlow = limbColor.mul(
    fresnel.mul(mix(float(0.28), float(1.45), rimSunlight)),
  );

  const { auroraEmissiveNode } = createNeptuneAuroraNode(uSunDirection);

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
    vaporized,
    vaporized.mul(vec3(0.19, 0.32, 0.6)),
    tritonDisc.mul(0.66),
  );
  material.emissiveNode = limbGlow
    .mul(transitShade)
    .add(auroraEmissiveNode.mul(oneMinus(tritonDisc.mul(0.8))));
  material.roughnessNode = float(0.66)
    .sub(cirrusVeil.mul(0.35))
    .sub(cloudRim.mul(0.15));
  material.metalness = 0;
  material.transparent = false;

  return {
    material,
    uColorMode,
    uSunDirection,
    uTritonPosition,
    uTritonRadius,
  };
}
