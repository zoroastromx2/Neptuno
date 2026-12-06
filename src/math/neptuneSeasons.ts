import { Vector3 } from "three";
import {
  NEPTUNE_GROUP_QUATERNION,
} from "./neptuneConstants";
import { J2000_EPOCH_MS, MS_PER_DAY } from "./simClock";

export const NEPTUNE_ORBITAL_DAYS = 60189.0;

export const SOUTHERN_SOLSTICE_2005_DAYS =
  (Date.UTC(2005, 2, 6, 0, 0, 0) - J2000_EPOCH_MS) /
  MS_PER_DAY;

export const EQUINOX_2046_DAYS =
  (Date.UTC(2046, 6, 8, 15, 13, 0) - J2000_EPOCH_MS) /
  MS_PER_DAY;

const TWO_PI = Math.PI * 2;
const RAD2DEG = 180 / Math.PI;
const DEG2RAD = Math.PI / 180;
const SEASONAL_PHASE_CORRECTION_DEG =
  -(
    ((EQUINOX_2046_DAYS - SOUTHERN_SOLSTICE_2005_DAYS) /
      NEPTUNE_ORBITAL_DAYS) *
      360 -
    90
  );
const NEPTUNE_NORTH_AXIS = new Vector3(0, 1, 0)
  .applyQuaternion(NEPTUNE_GROUP_QUATERNION)
  .normalize();
const _subSolarSun = new Vector3();
const _subSolarSolver = new Vector3();

export const liveSunDirection = new Vector3();

function solarLongitudeRad(daysSinceJ2000: number): number {
  const turns =
    (daysSinceJ2000 - SOUTHERN_SOLSTICE_2005_DAYS) /
    NEPTUNE_ORBITAL_DAYS;
  const longitudeDeg = 270 + turns * 360;
  return (
    ((longitudeDeg +
      SEASONAL_PHASE_CORRECTION_DEG) *
      DEG2RAD) %
    TWO_PI
  );
}

/**
 * Seasonal solar direction in the scene's J2000 ecliptic frame.
 * The 2046 equinox calibrates the phase; the nearby 2005 southern
 * solstice remains at Ls≈269.7°, which still yields the maximum
 * southern sub-solar latitude to one decimal place. The Sun remains
 * within the ecliptic plane while Neptune's 28.32° axial tilt
 * produces the seasonal sub-solar latitude.
 */
export function computeNeptuneSunDirection(
  daysSinceJ2000: number,
  out: Vector3,
): Vector3 {
  const longitudeRad = solarLongitudeRad(daysSinceJ2000);
  return out
    .set(
      -Math.sin(longitudeRad),
      0,
      Math.cos(longitudeRad),
    )
    .normalize();
}

export function computeSubSolarLatitudeDeg(
  daysSinceJ2000: number,
): number {
  computeNeptuneSunDirection(
    daysSinceJ2000,
    _subSolarSolver,
  );
  const northAlignment = _subSolarSun
    .copy(_subSolarSolver)
    .dot(NEPTUNE_NORTH_AXIS);
  return (
    Math.asin(
      Math.max(-1, Math.min(1, northAlignment)),
    ) * RAD2DEG
  );
}

export function getNeptuneSeasonLabelEs(
  daysSinceJ2000: number,
): string {
  const longitudeDeg =
    ((solarLongitudeRad(daysSinceJ2000) * RAD2DEG) %
      360 +
      360) %
    360;
  if (longitudeDeg >= 315 || longitudeDeg < 45) {
    return "Equinoccio Otoño Sur";
  }
  if (longitudeDeg < 135) {
    return "Invierno Austral";
  }
  if (longitudeDeg < 225) {
    return "Equinoccio Primavera Sur";
  }
  return "Verano Austral";
}

computeNeptuneSunDirection(0, liveSunDirection);
