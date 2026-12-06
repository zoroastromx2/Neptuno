import type { Node } from "three/webgpu";
import {
  abs,
  asin,
  atan,
  clamp,
  cos,
  exp,
  float,
  max,
  mix,
  mx_fractal_noise_float,
  oneMinus,
  pow,
  sin,
  smoothstep,
  vec3,
} from "three/tsl";

function wrappedLongitudeDelta(
  longitude: Node<"float">,
  center: Node<"float">,
): Node<"float"> {
  const delta = longitude.sub(center);
  return atan(sin(delta), cos(delta));
}

/**
 * Shared methane-ice cirrus field. The field lives in Neptune's rotating
 * body-local space and is reused by the elevated shell and the lower-deck
 * shadow lookup so both see exactly the same cloud geometry.
 */
export function evaluateMethaneCirrus(
  pUnit: Node<"vec3">,
  uSimShaderTime: Node<"float">,
): Node<"float"> {
  const sinLat = clamp(pUnit.y, -1.0, 1.0);
  const lat = asin(sinLat);
  const absLat = abs(lat);
  const cosLat = cos(lat);

  // Voyager 2 / Hubble zonal profile: retrograde equator, prograde ±70° jets.
  const equatorialRetro = pow(max(cosLat, 0.0), 2.2)
    .mul(-1.0);
  const polarPrograde = exp(
    pow(absLat.sub(1.22).div(0.24), 2.0).negate(),
  ).mul(0.58);
  const zonalSpeed = equatorialRetro.add(polarPrograde);

  const driftAngle = zonalSpeed.mul(uSimShaderTime).mul(0.16);
  const driftCos = cos(driftAngle);
  const driftSin = sin(driftAngle);
  const rx = pUnit.x.mul(driftCos).sub(pUnit.z.mul(driftSin));
  const rz = pUnit.x.mul(driftSin).add(pUnit.z.mul(driftCos));

  const warp = mx_fractal_noise_float(
    vec3(rx.mul(2.4), pUnit.y.mul(2.4), rz.mul(2.4)),
    2,
    2.0,
    0.5,
  );

  const primaryNoise = mx_fractal_noise_float(
    vec3(
      rx.mul(1.8),
      pUnit.y.mul(13.5).add(warp.mul(0.35)),
      rz.mul(1.8),
    ),
    4,
    2.15,
    0.52,
  );
  const primaryDensity = smoothstep(0.42, 0.76, primaryNoise);

  // A slightly faster secondary shear produces high, fine wisps.
  const secondaryDrift = zonalSpeed.mul(uSimShaderTime).mul(0.19);
  const secondaryCos = cos(secondaryDrift);
  const secondarySin = sin(secondaryDrift);
  const rx2 = pUnit.x.mul(secondaryCos).sub(pUnit.z.mul(secondarySin));
  const rz2 = pUnit.x.mul(secondarySin).add(pUnit.z.mul(secondaryCos));
  const secondaryNoise = mx_fractal_noise_float(
    vec3(rx2.mul(3.2), pUnit.y.mul(22.0), rz2.mul(3.2)),
    3,
    2.1,
    0.5,
  );
  const secondaryDensity = smoothstep(0.42, 0.76, secondaryNoise);

  const midLatitudeBands = smoothstep(0.14, 0.3, absLat).mul(
    oneMinus(smoothstep(0.98, 1.24, absLat)),
  );
  const equatorialWisps = oneMinus(
    smoothstep(0.02, 0.28, absLat),
  ).mul(0.22);
  const polarHood = smoothstep(1.28, 1.4, absLat).mul(
    oneMinus(smoothstep(1.49, 1.57, absLat)),
  ).mul(0.28);
  const beltWeight = clamp(
    midLatitudeBands.add(equatorialWisps).add(polarHood),
    0.0,
    1.0,
  );

  const longitude = atan(pUnit.z, pUnit.x);

  // Bright companion cirrus ridge at the southern edge of the Great Dark Spot.
  const ridgeLongitude = wrappedLongitudeDelta(
    longitude,
    float(0.35),
  );
  const ridgeLatitude = lat.add(0.35);
  const ridgeShape = exp(
    pow(ridgeLongitude.div(0.24), 2.0).negate().mul(1.2),
  ).mul(
    exp(pow(ridgeLatitude.div(0.045), 2.0).negate()),
  );
  const companionRidge = ridgeShape.mul(
    mix(float(0.55), float(1.0), primaryDensity),
  ).mul(0.5);

  // Voyager 2 "Scooter": a compact diamond that runs slightly faster in
  // longitude than the Great Dark Spot and periodically overtakes it.
  const scooterCenter = float(0.55).add(
    uSimShaderTime.mul(0.045),
  );
  const scooterLongitude = wrappedLongitudeDelta(
    longitude,
    scooterCenter,
  );
  const scooterLatitude = lat.add(0.733);
  const scooterDiamond = abs(scooterLongitude.mul(2.0)).add(
    abs(scooterLatitude.mul(10.0)),
  );
  const scooter = oneMinus(
    smoothstep(0.045, 0.135, scooterDiamond),
  ).mul(0.86);

  const filament = primaryDensity
    .mul(0.88)
    .add(secondaryDensity.mul(0.28))
    .clamp(0.0, 1.0);
  const baseDensity = filament.mul(beltWeight).mul(0.92);
  const features = companionRidge.add(
    scooter.mul(
      mix(float(0.62), float(1.0), primaryDensity),
    ),
  );

  return baseDensity
    .add(features.mul(oneMinus(baseDensity.mul(0.3))))
    .clamp(0.0, 1.0);
}
