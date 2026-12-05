import {
  DEG2RAD,
  NEPTUNE_EQ_RADIUS_KM,
  NEPTUNE_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import type { MoonDef } from "@/data/neptuneMoonsCatalog";
import { Quaternion, Vector3 } from "three";

const TWO_PI = Math.PI * 2;
const OUTER_SCALE_BASE = 72;
const OUTER_SCALE_GAIN = 195;
const OUTER_SCALE_REFERENCE_KM = 3_000_000;

function regularOrbitScale(semiMajorAxisKm: number): number {
  return (semiMajorAxisKm / NEPTUNE_EQ_RADIUS_KM) * NEPTUNE_RADIUS_WORLD;
}

function irregularOrbitScale(semiMajorAxisKm: number): number {
  return (
    OUTER_SCALE_BASE +
    OUTER_SCALE_GAIN *
      Math.log10(semiMajorAxisKm / OUTER_SCALE_REFERENCE_KM)
  );
}

export function solveEccentricAnomaly(
  meanAnomalyRad: number,
  eccentricity: number,
): number {
  const wrapped = Math.atan2(
    Math.sin(meanAnomalyRad),
    Math.cos(meanAnomalyRad),
  );
  let eccentricAnomaly = Math.max(
    -Math.PI,
    Math.min(Math.PI, wrapped + eccentricity * Math.sin(wrapped)),
  );

  for (let iteration = 0; iteration < 6; iteration += 1) {
    const residual =
      eccentricAnomaly -
      eccentricity * Math.sin(eccentricAnomaly) -
      wrapped;
    const derivative = 1 - eccentricity * Math.cos(eccentricAnomaly);
    if (Math.abs(derivative) < 1e-12) {
      break;
    }
    eccentricAnomaly -= residual / derivative;
  }

  return eccentricAnomaly;
}

function writePositionAtEccentricAnomaly(
  moon: MoonDef,
  eccentricAnomaly: number,
  outPos: Vector3,
  tiltQuaternion?: Quaternion,
): Vector3 {
  const sceneSemiMajorAxis =
    moon.category === "regular"
      ? regularOrbitScale(moon.semiMajorAxisKm)
      : irregularOrbitScale(moon.semiMajorAxisKm);
  const eccentricity = moon.eccentricity;
  const retrograde = moon.orbitalPeriodDays < 0;
  const inclination = retrograde
    ? Math.PI - moon.inclinationDeg * DEG2RAD
    : moon.inclinationDeg * DEG2RAD;
  const ascensionNode =
    moon.lanDeg * DEG2RAD + (retrograde ? Math.PI : 0);

  const xPerifocal =
    sceneSemiMajorAxis * (Math.cos(eccentricAnomaly) - eccentricity);
  const zPerifocal =
    sceneSemiMajorAxis *
    Math.sqrt(Math.max(0, 1 - eccentricity * eccentricity)) *
    Math.sin(eccentricAnomaly);

  const argument = moon.argPeriapsisDeg * DEG2RAD;
  const cosArgument = Math.cos(argument);
  const sinArgument = Math.sin(argument);
  const xArgument = xPerifocal * cosArgument - zPerifocal * sinArgument;
  const zArgument = xPerifocal * sinArgument + zPerifocal * cosArgument;

  const cosInclination = Math.cos(inclination);
  const sinInclination = Math.sin(inclination);
  const yInclined = -zArgument * sinInclination;
  const zInclined = zArgument * cosInclination;

  const cosNode = Math.cos(ascensionNode);
  const sinNode = Math.sin(ascensionNode);
  const xWorld = xArgument * cosNode + zInclined * sinNode;
  const zWorld = -xArgument * sinNode + zInclined * cosNode;

  outPos.set(xWorld, yInclined, zWorld);
  if (moon.category === "regular" && tiltQuaternion) {
    outPos.applyQuaternion(tiltQuaternion);
  }
  return outPos;
}

export function computeMoonPosition3D(
  moon: MoonDef,
  simDays: number,
  outPos: Vector3,
  tiltQuaternion?: Quaternion,
): Vector3 {
  const meanMotion = (TWO_PI / Math.abs(moon.orbitalPeriodDays)) *
    (moon.orbitalPeriodDays < 0 ? -1 : 1);
  const meanAnomaly =
    moon.meanAnomalyEpochDeg * DEG2RAD + meanMotion * simDays;
  const eccentricAnomaly = solveEccentricAnomaly(
    meanAnomaly,
    moon.eccentricity,
  );
  return writePositionAtEccentricAnomaly(
    moon,
    eccentricAnomaly,
    outPos,
    tiltQuaternion,
  );
}

export function sampleMoonOrbitPoints(
  moon: MoonDef,
  segments = 128,
  tiltQuaternion?: Quaternion,
): Vector3[] {
  const clampedSegments = Math.max(3, Math.floor(segments));
  const points: Vector3[] = [];
  for (let index = 0; index < clampedSegments; index += 1) {
    const eccentricAnomaly = (TWO_PI * index) / clampedSegments;
    points.push(
      writePositionAtEccentricAnomaly(
        moon,
        eccentricAnomaly,
        new Vector3(),
        tiltQuaternion,
      ),
    );
  }
  return points;
}

export const MOON_ORBIT_SCALE_NOTE =
  "Escala orbital exterior comprimida (log) — telemetría en valores reales";
