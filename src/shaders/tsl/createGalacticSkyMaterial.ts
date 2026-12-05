import { BackSide, Vector3 } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  abs,
  asin,
  atan,
  clamp,
  dot,
  exp,
  float,
  floor,
  fract,
  max,
  mix,
  mx_cell_noise_float,
  mx_fractal_noise_float,
  normalize,
  oneMinus,
  positionLocal,
  pow,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { SUN_DIRECTION } from "@/math/neptuneConstants";
import {
  GALACTIC_CENTER_VEC3,
  GALACTIC_EAST_VEC3,
  GALACTIC_NORTH_POLE_VEC3,
} from "@/math/celestialBasis";

const DEG2RAD = Math.PI / 180;

export function createGalacticSkyMaterial() {
  const uSkyExposure = uniform(1);
  const uFovScale = uniform(1);
  const uSunDirection = uniform(
    new Vector3().copy(SUN_DIRECTION).normalize(),
  );
  const uZodiacalIntensity = uniform(1);
  const material = new MeshBasicNodeMaterial();
  material.side = BackSide;
  material.depthWrite = false;
  material.transparent = false;

  const galUp = vec3(
    GALACTIC_NORTH_POLE_VEC3.x,
    GALACTIC_NORTH_POLE_VEC3.y,
    GALACTIC_NORTH_POLE_VEC3.z,
  );
  const galCenter = vec3(
    GALACTIC_CENTER_VEC3.x,
    GALACTIC_CENTER_VEC3.y,
    GALACTIC_CENTER_VEC3.z,
  );
  const galSide = vec3(
    GALACTIC_EAST_VEC3.x,
    GALACTIC_EAST_VEC3.y,
    GALACTIC_EAST_VEC3.z,
  );
  const lmcLon = 280.5 * DEG2RAD;
  const lmcLat = -32.9 * DEG2RAD;
  const lmcCosLat = Math.cos(lmcLat);
  const lmcDir = galCenter
    .mul(lmcCosLat * Math.cos(lmcLon))
    .add(galSide.mul(lmcCosLat * Math.sin(lmcLon)))
    .add(galUp.mul(Math.sin(lmcLat)));
  const smcLon = 302.8 * DEG2RAD;
  const smcLat = -44.3 * DEG2RAD;
  const smcCosLat = Math.cos(smcLat);
  const smcDir = galCenter
    .mul(smcCosLat * Math.cos(smcLon))
    .add(galSide.mul(smcCosLat * Math.sin(smcLon)))
    .add(galUp.mul(Math.sin(smcLat)));

  const skyColor = Fn(() => {
    const dir = positionLocal.normalize();
    const galLat = asin(clamp(dot(dir, galUp), -1.0, 1.0));
    const galLon = atan(dot(dir, galSide), dot(dir, galCenter));

    const thinLat = exp(
      pow(abs(galLat).div(0.14), 2.0).negate(),
    );
    const broadLat = exp(
      pow(abs(galLat).div(0.36), 2.0).negate(),
    ).mul(0.25);
    const bulge = exp(
      pow(galLon.div(0.55), 2.0).negate(),
    ).mul(exp(pow(galLat.div(0.24), 2.0).negate()));

    const cloudNoise = mx_fractal_noise_float(
      dir.mul(4.5),
      4,
      2.1,
      0.52,
    )
      .mul(0.5)
      .add(0.5);
    const clumpNoise = mx_fractal_noise_float(
      dir.mul(14.0),
      3,
      2.0,
      0.5,
    )
      .mul(0.5)
      .add(0.5);

    const band = thinLat
      .add(broadLat)
      .mul(mix(0.55, 1.25, cloudNoise))
      .mul(mix(0.72, 1.18, clumpNoise));
    const bulgeBoost = bulge.mul(mix(0.7, 1.7, clumpNoise));
    const bandIntensity = band.add(bulgeBoost.mul(1.15));

    const warp = mx_fractal_noise_float(
      dir.mul(3.4),
      3,
      2.0,
      0.5,
    ).mul(0.04);
    const warpedLat = galLat.add(warp);
    const midPlane = oneMinus(
      smoothstep(0.0, 0.15, abs(warpedLat)),
    );
    const dustNoise = mx_fractal_noise_float(
      vec3(galLon.mul(2.8), warpedLat.mul(12.0), 2.4),
      4,
      2.1,
      0.55,
    )
      .mul(0.5)
      .add(0.5);
    const rift = smoothstep(0.42, 0.78, dustNoise)
      .mul(midPlane)
      .mul(0.82);
    const bandWithRift = bandIntensity.mul(oneMinus(rift));

    const warm = clamp(bulge.mul(1.4).add(0.1), 0.0, 1.0);
    const nebulaColor = mix(
      vec3(0.11, 0.15, 0.24),
      vec3(0.32, 0.24, 0.16),
      warm,
    );

    const lmcGlow = exp(
      oneMinus(dot(dir, lmcDir)).mul(-70.0),
    )
      .mul(0.42)
      .mul(mix(0.55, 1.25, clumpNoise));
    const smcGlow = exp(
      oneMinus(dot(dir, smcDir)).mul(-110.0),
    )
      .mul(0.22)
      .mul(mix(0.5, 1.15, cloudNoise));

    const sunDirection = normalize(uSunDirection);
    const absEclLat = abs(dir.y);
    const cosSun = dot(dir, sunDirection);
    const sunForward = smoothstep(-0.25, 0.995, cosSun);
    const innerCone = exp(
      pow(absEclLat.div(0.11), 2.0).negate(),
    )
      .mul(pow(max(cosSun, 0.0), 3.5))
      .mul(0.22);
    const broadBand = exp(
      pow(absEclLat.div(0.24), 2.0).negate(),
    ).mul(float(0.022).add(sunForward.mul(0.055)));
    const zodiacalNoise = mx_fractal_noise_float(
      dir.mul(2.8),
      2,
      2.0,
      0.5,
    )
      .mul(0.12)
      .add(1.0);
    const antiSun = max(
      dot(dir, sunDirection.negate()),
      0.0,
    );
    const gegenschein = pow(antiSun, 26.0)
      .mul(exp(pow(absEclLat.div(0.16), 2.0).negate()))
      .mul(0.038);
    const zodiacalBase = innerCone
      .add(broadBand)
      .mul(zodiacalNoise)
      .add(gegenschein);
    const zodiacalWarmth = clamp(
      sunForward.mul(0.72).add(gegenschein.mul(9.0)),
      0.0,
      1.0,
    );
    const zodiacalColor = mix(
      vec3(0.16, 0.19, 0.24),
      vec3(0.3, 0.27, 0.22),
      zodiacalWarmth,
    );
    const zodiacal = zodiacalColor
      .mul(zodiacalBase)
      .mul(uZodiacalIntensity)
      .mul(uSkyExposure);

    const diffuse = clamp(
      nebulaColor
        .mul(bandWithRift)
        .mul(0.2)
        .add(vec3(0.09, 0.12, 0.19).mul(lmcGlow))
        .add(vec3(0.08, 0.1, 0.16).mul(smcGlow))
        .mul(uSkyExposure)
        .add(zodiacal),
      0.0,
      0.72,
    );

    const microCellA = floor(dir.mul(220.0));
    const microLocalA = fract(dir.mul(220.0)).sub(0.5);
    const microHashA = mx_cell_noise_float(microCellA);
    const microPointA = vec3(
      microHashA,
      mx_cell_noise_float(
        microCellA.add(vec3(17.17, 3.71, 9.13)),
      ),
      mx_cell_noise_float(
        microCellA.add(vec3(41.39, 87.11, 27.03)),
      ),
    )
      .sub(0.5)
      .mul(0.55);
    const microSharpness = float(70.0).div(
      uFovScale.mul(uFovScale),
    );
    const microA = exp(
      dot(
        microLocalA.sub(microPointA),
        microLocalA.sub(microPointA),
      )
        .mul(microSharpness)
        .negate(),
    ).mul(smoothstep(0.988, 0.999, microHashA));

    const microCellB = floor(dir.mul(480.0));
    const microLocalB = fract(dir.mul(480.0)).sub(0.5);
    const microHashB = mx_cell_noise_float(microCellB);
    const microPointB = vec3(
      mx_cell_noise_float(
        microCellB.add(vec3(13.31, 71.97, 5.53)),
      ),
      microHashB,
      mx_cell_noise_float(
        microCellB.add(vec3(57.43, 23.87, 91.19)),
      ),
    )
      .sub(0.5)
      .mul(0.55);
    const microB = exp(
      dot(
        microLocalB.sub(microPointB),
        microLocalB.sub(microPointB),
      )
        .mul(microSharpness.mul(1.6))
        .negate(),
    ).mul(smoothstep(0.991, 0.9995, microHashB));
    const bandWeight = clamp(
      thinLat.add(broadLat).mul(1.5),
      0.0,
      1.0,
    );
    const microStars = microA
      .add(microB.mul(0.55))
      .mul(mix(0.22, 1.0, bandWeight))
      .mul(uFovScale)
      .mul(uSkyExposure)
      .mul(0.1);
    const microColor = vec3(0.65, 0.76, 0.95).mul(microStars);

    return diffuse
      .add(vec3(0.0012, 0.0016, 0.0028))
      .add(microColor);
  })();

  material.colorNode = skyColor;
  return {
    material,
    uniforms: {
      uSkyExposure,
      uFovScale,
      uSunDirection,
      uZodiacalIntensity,
    },
  };
}
