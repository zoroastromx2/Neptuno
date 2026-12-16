import { Vector3 } from "three";
import {
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_RADIUS_WORLD,
  NEPTUNE_POLAR_RADIUS_WORLD,
  TRITON_ORBIT_NORMAL,
  TRITON_SEMI_MAJOR_AXIS_WORLD,
  computeTritonPosition3D,
} from "./neptuneConstants";
import {
  NEPTUNE_ORBITAL_DAYS,
  computeNeptuneSunDirection,
} from "./neptuneSeasons";
import { J2000_EPOCH_MS, MS_PER_DAY } from "./simClock";

export type TritonEventKind =
  | "TRANSIT_SHADOW"
  | "OCCULTATION";

export interface TritonEclipseEvent {
  kind: TritonEventKind;
  midEpochMs: number;
  startEpochMs: number;
  endEpochMs: number;
  durationMinutes: number;
  minImpactParamRN: number;
  shadowLatitudeDeg: number;
  tritonPosAtMid: [number, number, number];
  shadowHitWorld: [number, number, number];
  sunDirAtMid: [number, number, number];
}

const RAD2DEG = 180 / Math.PI;
const COARSE_STEP_DAYS = 0.04;
const SEASONAL_HOP_DAYS = 15;
const COARSE_HORIZON_DAYS = 365;
const SEASONAL_HORIZON_DAYS = 90 * 365.25;
const HIT_IMPACT_RN = 0.94;
const CONTACT_IMPACT_RN = 0.98;
const CLEARANCE_HIT_RN = 1.08;
const _tritonPos = new Vector3();
const _sunDir = new Vector3();
const _tritonLocal = new Vector3();
const _sunLocal = new Vector3();
const _invNeptuneTilt = NEPTUNE_GROUP_QUATERNION.clone().invert();
const _perpendicular = new Vector3();
const _oblatePerp = new Vector3();
const _scaledTriton = new Vector3();
const _scaledRay = new Vector3();
const _shadowHit = new Vector3();
let _lastAlong = 0;
let _lastImpactRN = Infinity;

function evaluateGeometry(day: number): number {
  computeTritonPosition3D(day, _tritonPos);
  computeNeptuneSunDirection(day, _sunDir);
  _tritonLocal
    .copy(_tritonPos)
    .applyQuaternion(_invNeptuneTilt);
  _sunLocal
    .copy(_sunDir)
    .applyQuaternion(_invNeptuneTilt);
  _lastAlong = _tritonLocal.dot(_sunLocal);
  _perpendicular
    .copy(_tritonLocal)
    .addScaledVector(_sunLocal, -_lastAlong);
  _oblatePerp.set(
    _perpendicular.x / NEPTUNE_RADIUS_WORLD,
    _perpendicular.y / NEPTUNE_POLAR_RADIUS_WORLD,
    _perpendicular.z / NEPTUNE_RADIUS_WORLD,
  );
  _lastImpactRN = _oblatePerp.length();
  return _lastImpactRN;
}

function matchesKind(kind: TritonEventKind): boolean {
  return kind === "TRANSIT_SHADOW"
    ? _lastAlong > 0 && _lastImpactRN < HIT_IMPACT_RN
    : _lastAlong < 0 && _lastImpactRN < HIT_IMPACT_RN;
}

function hasSeasonalClearance(day: number): boolean {
  computeNeptuneSunDirection(day, _sunDir);
  const orbitPlaneDistance =
    Math.abs(_sunDir.dot(TRITON_ORBIT_NORMAL)) *
    TRITON_SEMI_MAJOR_AXIS_WORLD /
    NEPTUNE_RADIUS_WORLD;
  return orbitPlaneDistance < CLEARANCE_HIT_RN;
}

function findNextClearanceDay(
  fromDay: number,
  direction: 1 | -1,
): number {
  if (hasSeasonalClearance(fromDay)) {
    return fromDay;
  }
  computeNeptuneSunDirection(fromDay, _sunDir);
  const nx = TRITON_ORBIT_NORMAL.x;
  const nz = TRITON_ORBIT_NORMAL.z;
  const radial = Math.hypot(nx, nz);
  const limit =
    CLEARANCE_HIT_RN *
    NEPTUNE_RADIUS_WORLD /
    TRITON_SEMI_MAJOR_AXIS_WORLD;
  if (radial <= limit) {
    return fromDay;
  }
  const solarLongitude = Math.atan2(-_sunDir.x, _sunDir.z);
  const normalAzimuth = Math.atan2(-nx, nz);
  const theta = solarLongitude - normalAzimuth;
  const halfWidthRad = Math.asin(limit / radial);
  const dailyRate = (Math.PI * 2) / NEPTUNE_ORBITAL_DAYS;
  const offsetRadians =
    direction === 1
      ? Math.PI / 2 - theta
      : theta - Math.PI / 2;
  const wrapped =
    ((offsetRadians % Math.PI) + Math.PI) % Math.PI;
  const offsetDays =
    (wrapped - halfWidthRad) / dailyRate;
  return fromDay + direction * Math.max(0, offsetDays);
}

function scanRange(
  fromDay: number,
  steps: number,
  direction: 1 | -1,
  kind: TritonEventKind,
): number | null {
  for (let index = 0; index <= steps; index += 1) {
    const day =
      fromDay + direction * index * COARSE_STEP_DAYS;
    evaluateGeometry(day);
    if (matchesKind(kind)) {
      return day;
    }
  }
  return null;
}

function refineMidpoint(
  hitDay: number,
  kind: TritonEventKind,
): number {
  let coarseDay = hitDay;
  let coarseImpact = evaluateGeometry(hitDay);

  for (
    let offset = -0.75;
    offset <= 0.75;
    offset += 0.01
  ) {
    const day = hitDay + offset;
    const impact = evaluateGeometry(day);
    if (
      (kind === "TRANSIT_SHADOW"
        ? _lastAlong > 0
        : _lastAlong < 0) &&
      impact < coarseImpact
    ) {
      coarseImpact = impact;
      coarseDay = day;
    }
  }

  let fineDay = coarseDay;
  let fineImpact = coarseImpact;
  for (
    let offset = -0.01;
    offset <= 0.01;
    offset += 0.0005
  ) {
    const day = coarseDay + offset;
    const impact = evaluateGeometry(day);
    if (
      (kind === "TRANSIT_SHADOW"
        ? _lastAlong > 0
        : _lastAlong < 0) &&
      impact < fineImpact
    ) {
      fineImpact = impact;
      fineDay = day;
    }
  }

  let low = fineDay - 0.001;
  let high = fineDay + 0.001;
  const phi = (Math.sqrt(5) - 1) / 2;
  let x1 = high - (high - low) * phi;
  let x2 = low + (high - low) * phi;
  let f1 = evaluateGeometry(x1);
  let f2 = evaluateGeometry(x2);

  for (let iteration = 0; iteration < 14; iteration += 1) {
    if (f1 < f2) {
      high = x2;
      x2 = x1;
      f2 = f1;
      x1 = high - (high - low) * phi;
      f1 = evaluateGeometry(x1);
    } else {
      low = x1;
      x1 = x2;
      f1 = f2;
      x2 = low + (high - low) * phi;
      f2 = evaluateGeometry(x2);
    }
  }

  return (low + high) / 2;
}

function solveContactDay(
  midDay: number,
  direction: 1 | -1,
  kind: TritonEventKind,
): number {
  const step = 0.0005;
  let previousDay = midDay;
  evaluateGeometry(midDay);

  for (let index = 1; index <= 4_000; index += 1) {
    const day = midDay + direction * index * step;
    const impact = evaluateGeometry(day);
    const along = _lastAlong;
    const stillSameSide =
      kind === "TRANSIT_SHADOW"
        ? along > 0
        : along < 0;
    if (
      impact >= CONTACT_IMPACT_RN ||
      !stillSameSide
    ) {
      let low = previousDay;
      let high = day;
      for (let iteration = 0; iteration < 18; iteration += 1) {
        const middle = (low + high) / 2;
        evaluateGeometry(middle);
        const middleSameSide =
          kind === "TRANSIT_SHADOW"
            ? _lastAlong > 0
            : _lastAlong < 0;
        if (
          _lastImpactRN < CONTACT_IMPACT_RN &&
          middleSameSide
        ) {
          low = middle;
        } else {
          high = middle;
        }
      }
      return (low + high) / 2;
    }
    previousDay = day;
  }

  return midDay + direction * 2;
}

function solveShadowHit(
  day: number,
  out: Vector3,
): number | null {
  computeTritonPosition3D(day, _tritonPos);
  computeNeptuneSunDirection(day, _sunDir);
  _tritonLocal
    .copy(_tritonPos)
    .applyQuaternion(_invNeptuneTilt);
  _sunLocal
    .copy(_sunDir)
    .applyQuaternion(_invNeptuneTilt);
  _scaledTriton.set(
    _tritonLocal.x / NEPTUNE_RADIUS_WORLD,
    _tritonLocal.y / NEPTUNE_POLAR_RADIUS_WORLD,
    _tritonLocal.z / NEPTUNE_RADIUS_WORLD,
  );
  _scaledRay.set(
    -_sunLocal.x / NEPTUNE_RADIUS_WORLD,
    -_sunLocal.y / NEPTUNE_POLAR_RADIUS_WORLD,
    -_sunLocal.z / NEPTUNE_RADIUS_WORLD,
  );
  const a = _scaledRay.dot(_scaledRay);
  const b = 2 * _scaledTriton.dot(_scaledRay);
  const c = _scaledTriton.dot(_scaledTriton) - 1;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) {
    return null;
  }
  const t = (-b - Math.sqrt(discriminant)) / (2 * a);
  if (t < 0) {
    return null;
  }
  out.set(
    _tritonLocal.x - _sunLocal.x * t,
    _tritonLocal.y - _sunLocal.y * t,
    _tritonLocal.z - _sunLocal.z * t,
  );
  const latitude = Math.atan2(
    out.y,
    Math.hypot(out.x, out.z),
  ) * RAD2DEG;
  out.applyQuaternion(NEPTUNE_GROUP_QUATERNION);
  return latitude;
}

export function findTritonEvent(
  fromDaysSinceJ2000: number,
  kind: TritonEventKind,
  direction: 1 | -1,
): TritonEclipseEvent | null {
  if (!Number.isFinite(fromDaysSinceJ2000)) {
    return null;
  }

  const startDay =
    fromDaysSinceJ2000 + direction * 0.12;
  let hitDay: number | null = scanRange(
    startDay,
    Math.ceil(COARSE_HORIZON_DAYS / COARSE_STEP_DAYS),
    direction,
    kind,
  );

  if (hitDay === null) {
    const seasonalStart =
      startDay + direction * COARSE_HORIZON_DAYS;
    const seasonalEnd =
      seasonalStart + direction * SEASONAL_HORIZON_DAYS;
    const firstClearDay = findNextClearanceDay(
      seasonalStart,
      direction,
    );
    const seasonalSteps = Math.ceil(
      SEASONAL_HORIZON_DAYS / SEASONAL_HOP_DAYS,
    );
    if (
      direction === 1
        ? firstClearDay <= seasonalEnd
        : firstClearDay >= seasonalEnd
    ) {
      for (
        let index = 0;
        index <= seasonalSteps;
        index += 1
      ) {
        const day =
          firstClearDay +
          direction * index * SEASONAL_HOP_DAYS;
        if (
          direction === 1
            ? day > seasonalEnd
            : day < seasonalEnd
        ) {
          break;
        }
        if (!hasSeasonalClearance(day)) {
          continue;
        }
        const fineHit = scanRange(
          day,
          SEASONAL_HOP_DAYS / COARSE_STEP_DAYS,
          direction,
          kind,
        );
        if (fineHit !== null) {
          hitDay = fineHit;
          break;
        }
      }
    }
  }

  if (hitDay === null) {
    return null;
  }

  const midDay = refineMidpoint(hitDay, kind);
  evaluateGeometry(midDay);
  const midImpact = _lastImpactRN;
  const startDayContact = solveContactDay(
    midDay,
    -1,
    kind,
  );
  const endDayContact = solveContactDay(
    midDay,
    1,
    kind,
  );

  computeTritonPosition3D(midDay, _tritonPos);
  computeNeptuneSunDirection(midDay, _sunDir);
  _tritonLocal
    .copy(_tritonPos)
    .applyQuaternion(_invNeptuneTilt);

  let shadowLatitudeDeg = Math.atan2(
    _tritonLocal.y,
    Math.hypot(_tritonLocal.x, _tritonLocal.z),
  ) * RAD2DEG;
  _shadowHit.set(0, 0, 0);
  if (kind === "TRANSIT_SHADOW") {
    const hitLatitude = solveShadowHit(midDay, _shadowHit);
    if (hitLatitude !== null) {
      shadowLatitudeDeg = hitLatitude;
    }
  }

  const midEpochMs =
    J2000_EPOCH_MS + midDay * MS_PER_DAY;
  const startEpochMs =
    J2000_EPOCH_MS + startDayContact * MS_PER_DAY;
  const endEpochMs =
    J2000_EPOCH_MS + endDayContact * MS_PER_DAY;

  return {
    kind,
    midEpochMs,
    startEpochMs,
    endEpochMs,
    durationMinutes: Math.max(
      0,
      (endEpochMs - startEpochMs) / 60_000,
    ),
    minImpactParamRN: midImpact,
    shadowLatitudeDeg,
    tritonPosAtMid: [
      _tritonPos.x,
      _tritonPos.y,
      _tritonPos.z,
    ],
    shadowHitWorld: [
      _shadowHit.x,
      _shadowHit.y,
      _shadowHit.z,
    ],
    sunDirAtMid: [
      _sunDir.x,
      _sunDir.y,
      _sunDir.z,
    ],
  };
}
