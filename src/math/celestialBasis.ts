import { Vector3 } from "three";
import { equatorialToEclipticDir } from "@/data/brightStarsCatalog";

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const GALACTIC_NORTH_RA_HOURS =
  12 + 51 / 60 + 26.28 / 3600;
const GALACTIC_NORTH_DEC_DEG = 27.1283;
const GALACTIC_CENTER_RA_HOURS =
  17 + 45 / 60 + 40.04 / 3600;
const GALACTIC_CENTER_DEC_DEG = -29.0078;

const northScratch = equatorialToEclipticDir(
  GALACTIC_NORTH_RA_HOURS,
  GALACTIC_NORTH_DEC_DEG,
  new Vector3(),
);
const centerRaw = equatorialToEclipticDir(
  GALACTIC_CENTER_RA_HOURS,
  GALACTIC_CENTER_DEC_DEG,
  new Vector3(),
);
const centerScratch = centerRaw
  .addScaledVector(
    northScratch,
    -centerRaw.dot(northScratch),
  )
  .normalize();
const eastScratch = new Vector3()
  .crossVectors(northScratch, centerScratch)
  .normalize();

export const GALACTIC_NORTH_POLE_VEC3 = northScratch;
export const GALACTIC_CENTER_VEC3 = centerScratch;
export const GALACTIC_EAST_VEC3 = eastScratch;

export const GALACTIC_NORTH_POLE_XYZ = [
  northScratch.x,
  northScratch.y,
  northScratch.z,
] as const;
export const GALACTIC_CENTER_XYZ = [
  centerScratch.x,
  centerScratch.y,
  centerScratch.z,
] as const;
export const GALACTIC_EAST_XYZ = [
  eastScratch.x,
  eastScratch.y,
  eastScratch.z,
] as const;

export const GALACTIC_INCLINATION_DEG =
  Math.acos(northScratch.y) * RAD2DEG;

export function eclipticLonLatToDir(
  lonDeg: number,
  latDeg: number,
  out: Vector3,
): Vector3 {
  const lon = lonDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return out.set(
    cosLat * Math.cos(lon),
    Math.sin(lat),
    cosLat * Math.sin(lon),
  );
}

export function galacticLonLatToDir(
  lDeg: number,
  bDeg: number,
  out: Vector3,
): Vector3 {
  const lon = lDeg * DEG2RAD;
  const lat = bDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return out
    .copy(GALACTIC_CENTER_VEC3)
    .multiplyScalar(cosLat * Math.cos(lon))
    .addScaledVector(
      GALACTIC_EAST_VEC3,
      cosLat * Math.sin(lon),
    )
    .addScaledVector(
      GALACTIC_NORTH_POLE_VEC3,
      Math.sin(lat),
    )
    .normalize();
}
