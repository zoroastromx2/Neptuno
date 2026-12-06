import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  Fn,
  uniform,
  float,
  vec3,
  vec4,
  positionLocal,
  positionWorld,
  cameraPosition,
  sin,
  cos,
  atan,
  exp,
  pow,
  sqrt,
  max,
  dot,
  normalize,
  oneMinus,
  smoothstep,
  mix,
  step,
  mx_fractal_noise_float,
} from "three/tsl";
import {
  NEPTUNE_POLAR_RADIUS_RATIO,
} from "@/math/neptuneConstants";

export interface NeptuneRingsUniforms {
  uSunDirection: ReturnType<typeof uniform<"vec3">>;
  uLocalSunDir: ReturnType<typeof uniform<"vec3">>;
  uPlanetRadius: ReturnType<typeof uniform<"float">>;
  uOblateness: ReturnType<typeof uniform<"float">>;
  uArcPhaseRad: ReturnType<typeof uniform<"float">>;
  uRingExposure: ReturnType<typeof uniform<"float">>;
  uRingVisibility: ReturnType<typeof uniform<"float">>;
  uResonanceVisibility: ReturnType<typeof uniform<"float">>;
}

export function createNeptuneRingsMaterial(planetRadius = 10.0) {
  const uSunDirection = uniform(new THREE.Vector3(1, 0.15, 0.4).normalize());
  const uLocalSunDir = uniform(new THREE.Vector3(1, 0.15, 0.4).normalize());
  const uPlanetRadius = uniform(planetRadius);
  const uOblateness = uniform(NEPTUNE_POLAR_RADIUS_RATIO);
  const uArcPhaseRad = uniform(0);
  const uRingExposure = uniform(1.35);
  const uRingVisibility = uniform(1);
  const uResonanceVisibility = uniform(1);

  // Distancia angular envuelta exactamente en [-PI, +PI]
  const wrappedAngleDist = Fn(
    ([a, b]: [Node<"float">, Node<"float">]) => {
      const diff = a.sub(b);
      return atan(sin(diff), cos(diff));
    },
  );

  // Perfil gaussiano de un arco individual del Anillo Adams
  const adamsArcMask = Fn(
    ([theta, centerRad, halfWidthRad, weight]: [
      Node<"float">,
      Node<"float">,
      Node<"float">,
      Node<"float">,
    ]) => {
      const d = wrappedAngleDist(theta, centerRad).div(halfWidthRad);
      return exp(d.mul(d).negate().mul(2.2)).mul(weight);
    },
  );

  // Cálculo unificado de densidad + iluminación física
  const ringEvaluation = Fn(() => {
    // 1. Coordenadas polares en radios de Neptuno (R_N)
    const r = positionLocal.xz.length().div(uPlanetRadius);
    const theta = atan(positionLocal.z, positionLocal.x);

    // 2. Perfiles radiales de los anillos principales de Neptuno
    const galle = exp(pow(r.sub(1.69).div(0.085), 2.0).negate()).mul(0.11);

    const leVerrier = exp(
      pow(r.sub(2.15).div(0.008), 2.0).negate(),
    ).mul(0.32);

    const lassell = smoothstep(2.14, 2.17, r)
      .mul(oneMinus(smoothstep(2.31, 2.34, r)))
      .mul(0.065);

    const arago = exp(pow(r.sub(2.33).div(0.006), 2.0).negate()).mul(0.18);

    // 3. Anillo Adams (2.54 R_N) + los 4 arcos resonantes con Galatea
    const adamsBaseRadial = exp(
      pow(r.sub(2.54).div(0.0075), 2.0).negate(),
    );
    const phase = uArcPhaseRad;

    // Separación angular real dentro de un sector de ~40° (0.70 rad)
    const arcFraternite = adamsArcMask(
      theta,
      phase.add(0.0),
      float(0.095),
      float(1.0),
    );
    const arcEgalite = adamsArcMask(
      theta,
      phase.add(0.24),
      float(0.048),
      float(0.88),
    );
    const arcLiberte = adamsArcMask(
      theta,
      phase.add(0.41),
      float(0.036),
      float(0.76),
    );
    const arcCourage = adamsArcMask(
      theta,
      phase.add(0.57),
      float(0.02),
      float(0.58),
    );

    // Granularidad microscópica de cúmulos de polvo/hielo dentro de los arcos
    const clumpNoise = mx_fractal_noise_float(
      vec3(theta.mul(18.0).sub(phase.mul(18.0)), r.mul(45.0), float(1.7)),
      3,
      2.1,
      0.5,
    );
    const clumpMod = mix(0.65, 1.35, smoothstep(-0.3, 0.5, clumpNoise));

    const adamsArcsDensity = arcFraternite
      .add(arcEgalite)
      .add(arcLiberte)
      .add(arcCourage)
      .mul(clumpMod)
      .mul(uResonanceVisibility);

    // Anillo base continuo tenue (0.14) + arcos brillantes (hasta ~1.35)
    const adamsTotal = adamsBaseRadial.mul(float(0.14).add(adamsArcsDensity));

    const totalDensity = galle
      .add(leVerrier)
      .add(lassell)
      .add(arago)
      .add(adamsTotal);

    // 4. Sombra analítica del esferoide oblato de Neptuno (en espacio local)
    const invRadii = vec3(
      float(1.0).div(uPlanetRadius),
      float(1.0).div(uPlanetRadius.mul(uOblateness)),
      float(1.0).div(uPlanetRadius),
    );
    const pScaled = positionLocal.mul(invRadii);
    const dScaled = normalize(uLocalSunDir.mul(invRadii));

    const b = dot(pScaled, dScaled);
    const isBehindPlanet = step(0.0, b.negate());
    const closestDistSq = max(dot(pScaled, pScaled).sub(b.mul(b)), 0.0);
    const closestDist = sqrt(closestDistSq);

    // Penumbra suave en el borde de la atmósfera de Neptuno
    const shadowFactor = mix(
      float(1.0),
      smoothstep(0.975, 1.025, closestDist),
      isBehindPlanet,
    );

    // 5. Dispersión frontal de Mie (Henyey-Greenstein) para polvo oscuro silicato
    const viewDir = normalize(positionWorld.sub(cameraPosition));
    const cosTheta = dot(viewDir, normalize(uSunDirection));
    const g = float(0.8);
    const g2 = g.mul(g);

    const denom = max(
      float(1.0).add(g2).sub(g.mul(2.0).mul(cosTheta)),
      0.001,
    );
    const phaseHG = float(1.0)
      .sub(g2)
      .div(pow(denom, 1.5).mul(12.56637));

    // Base difusa rojiza baja + fuerte lóbulo frontal a contraluz
    const scattering = float(0.22).add(phaseHG.mul(2.6));

    // Tinte realista: polvo oscuro ligeramente rojizo-pardo + brillo azul en sombra
    const dustColor = vec3(0.78, 0.72, 0.68);
    const neptuneShine = vec3(0.18, 0.42, 0.65).mul(0.09);

    const litColor = dustColor
      .mul(scattering)
      .mul(shadowFactor)
      .add(neptuneShine)
      .mul(uRingExposure);

    // Opacidad física modulada por la dispersión para que a contraluz destaquen los arcos
    const alpha = totalDensity
      .mul(mix(float(0.45), float(1.0), smoothstep(0.2, 1.8, scattering)))
      .clamp(0.0, 0.92);

    const ringVisibility = uRingVisibility.clamp(0.0, 1.0);
    return vec4(
      litColor.mul(ringVisibility),
      alpha.mul(ringVisibility),
    );
  });

  const ringRgba = ringEvaluation();

  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  material.colorNode = ringRgba.rgb;
  material.opacityNode = ringRgba.a;

  return {
    material,
    uniforms: {
      uSunDirection,
      uLocalSunDir,
      uPlanetRadius,
      uOblateness,
      uArcPhaseRad,
      uRingExposure,
      uRingVisibility,
      uResonanceVisibility,
    } satisfies NeptuneRingsUniforms,
  };
}
