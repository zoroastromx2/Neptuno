import {
  Fn,
  uniform,
  float,
  vec3,
  positionLocal,
  normalWorld,
  atan,
  exp,
  abs,
  max,
  dot,
  normalize,
  oneMinus,
  smoothstep,
  mix,
  mx_fractal_noise_float,
} from "three/tsl";
import {
  MAGNETIC_DIPOLE_OFFSET_COMPONENTS,
  MAGNETIC_DIPOLE_TILT_RAD,
} from "@/math/neptuneConstants";
import { uSimShaderTime } from "./simTimeUniform";

export interface NeptuneAuroraUniforms {
  uSunDirection: ReturnType<typeof uniform<"vec3">>;
  uAuroraIntensity: ReturnType<typeof uniform<"float">>;
  uAuroraSpeed: ReturnType<typeof uniform<"float">>;
  uAuroraVisibility: ReturnType<typeof uniform<"float">>;
}

export function createNeptuneAuroraNode(
  uSunDirection: ReturnType<typeof uniform<"vec3">>,
) {
  const uAuroraIntensity = uniform(1.85);
  const uAuroraSpeed = uniform(0.28);
  const uAuroraVisibility = uniform(1);

  // Constantes geofísicas del dipolo de Neptuno (Voyager 2 / JWST)
  const TILT_RAD = MAGNETIC_DIPOLE_TILT_RAD;
  const COS_TILT = float(Math.cos(TILT_RAD));
  const SIN_TILT = float(Math.sin(TILT_RAD));

  // Desplazamiento de ~0.55 R_N desde el centro geométrico
  const DIPOLE_OFFSET = vec3(...MAGNETIC_DIPOLE_OFFSET_COMPONENTS);

  const auroraEmissiveNode = Fn(() => {
    // 1. Coordenada unitaria independiente de la escala del planeta
    const pUnit = normalize(positionLocal);

    // 2. Traslación al centro real del dipolo magnético
    const pOffset = pUnit.sub(DIPOLE_OFFSET);
    const dipoleDist = pOffset.length();

    // 3. Rotación de 47° en el plano YZ para alinear con el eje magnético
    const magX = pOffset.x;
    const magY = pOffset.y.mul(COS_TILT).sub(pOffset.z.mul(SIN_TILT));
    const magZ = pOffset.y.mul(SIN_TILT).add(pOffset.z.mul(COS_TILT));
    const magDir = normalize(vec3(magX, magY, magZ));

    // 4. Óvalo auroral en coordenadas magnéticas
    const absMagLat = abs(magDir.y);
    const magLon = atan(magDir.z, magDir.x);

    // Perturbación orgánica de la latitud del óvalo (cortinas ondulantes)
    const t = uSimShaderTime.mul(uAuroraSpeed);
    const wavePos = vec3(
      magDir.x.mul(3.2).add(t.mul(0.6)),
      magDir.y.mul(3.2),
      magDir.z.mul(3.2).sub(t.mul(0.45)),
    );
    const ovalWarp = mx_fractal_noise_float(wavePos, 3, 2.0, 0.5).mul(0.055);

    // Perfil gaussiano del anillo auroral
    const distFromOval = absMagLat.add(ovalWarp).sub(0.89);
    const ovalBand = exp(distFromOval.mul(distFromOval).negate().mul(520.0));

    // 5. Filamentos verticales de alta frecuencia a lo largo de la longitud magnética
    const curtainCoord = vec3(
      magLon.mul(4.5),
      absMagLat.mul(10.0).sub(t.mul(1.2)),
      t.mul(0.35),
    );
    const curtainNoise = mx_fractal_noise_float(curtainCoord, 4, 2.15, 0.55);
    const curtains = smoothstep(0.12, 0.72, curtainNoise);

    // 6. Asimetría física: donde la superficie está más lejos del dipolo (campo débil),
    // las partículas cargadas precipitan más profundo en la atmósfera -> mayor brillo
    const weakFieldBoost = smoothstep(0.65, 1.45, dipoleDist)
      .mul(0.75)
      .add(0.45);

    // 7. Máscara día/noche: nítida en el lado nocturno, sutil en el crepúsculo
    const ndl = dot(normalize(normalWorld), normalize(uSunDirection));
    const nightVisibility = oneMinus(smoothstep(-0.22, 0.28, ndl))
      .mul(0.88)
      .add(0.12);

    // 8. Gradiente espectral H3+ / Metano ionizado (cian eléctrico -> violeta en el borde)
    const coreColor = vec3(0.18, 0.92, 1.15);
    const edgeColor = vec3(0.55, 0.22, 1.35);
    const spectralColor = mix(
      edgeColor,
      coreColor,
      smoothstep(0.25, 0.85, ovalBand),
    );

    const energy = ovalBand
      .mul(curtains)
      .mul(weakFieldBoost)
      .mul(nightVisibility)
      .mul(uAuroraIntensity)
      .mul(uAuroraVisibility);

    return spectralColor.mul(max(energy, 0.0));
  })();

  return {
    auroraEmissiveNode,
    uniforms: {
      uSunDirection,
      uAuroraIntensity,
      uAuroraSpeed,
      uAuroraVisibility,
    } satisfies NeptuneAuroraUniforms,
  };
}
