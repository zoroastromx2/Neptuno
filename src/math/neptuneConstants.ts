import { Quaternion, Vector3, type Group } from "three";

export const DEG2RAD = Math.PI / 180;

export const NEPTUNE_EQ_RADIUS_KM = 24764;
export const NEPTUNE_POLAR_RADIUS_KM = 24341;
export const NEPTUNE_RADIUS_WORLD = 10;
export const KM_PER_UNIT = NEPTUNE_EQ_RADIUS_KM / NEPTUNE_RADIUS_WORLD;
export const NEPTUNE_POLAR_RADIUS_WORLD =
  NEPTUNE_RADIUS_WORLD * (NEPTUNE_POLAR_RADIUS_KM / NEPTUNE_EQ_RADIUS_KM);
export const NEPTUNE_AXIAL_TILT_DEG = 28.32;
export const NEPTUNE_AXIAL_TILT_RAD = NEPTUNE_AXIAL_TILT_DEG * DEG2RAD;
export const NEPTUNE_ROTATION_PERIOD_H = 16.11;
export const NEPTUNE_ROTATION_PERIOD_S = NEPTUNE_ROTATION_PERIOD_H * 3600;

export const MAGNETIC_DIPOLE_TILT_DEG = 47;
export const MAGNETIC_DIPOLE_TILT_RAD = MAGNETIC_DIPOLE_TILT_DEG * DEG2RAD;
export const MAGNETIC_DIPOLE_OFFSET_COMPONENTS = [
  0.18, -0.32, 0.41,
] as const;
export const MAGNETIC_EQUATORIAL_FIELD_NT = 14_000;
const MAGNETIC_DIPOLE_OFFSET_CPU = new Vector3(
  ...MAGNETIC_DIPOLE_OFFSET_COMPONENTS,
);
const MAGNETIC_TILT_COS = Math.cos(MAGNETIC_DIPOLE_TILT_RAD);
const MAGNETIC_TILT_SIN = Math.sin(MAGNETIC_DIPOLE_TILT_RAD);
const _probeLocal = new Vector3();

export const TRITON_RADIUS_KM = 1353.4;
export const TRITON_RADIUS_WORLD = TRITON_RADIUS_KM / KM_PER_UNIT;
export const TRITON_ORBIT_INCLINATION_DEG = 156.885;
export const TRITON_ORBIT_INCLINATION_RAD =
  TRITON_ORBIT_INCLINATION_DEG * DEG2RAD;
export const TRITON_ORBIT_PERIOD_DAYS = -5.877;
export const TRITON_ORBIT_PERIOD_S = TRITON_ORBIT_PERIOD_DAYS * 86400;
export const TRITON_SEMI_MAJOR_AXIS_KM = 354_759;
export const TRITON_SEMI_MAJOR_AXIS_WORLD =
  TRITON_SEMI_MAJOR_AXIS_KM / KM_PER_UNIT;

export const NEPTUNE_MU_KM3_S2 = 6.835e6;
export const NEPTUNE_MU_WORLD =
  NEPTUNE_MU_KM3_S2 / KM_PER_UNIT ** 3;
// 1 real second of pilot flight represents 513 simulation seconds.
export const PROBE_TIME_SCALE = 513;
export function getProbeMuWorld(timeScale: number): number {
  return NEPTUNE_MU_WORLD * timeScale * timeScale;
}
export const PROBE_MU_WORLD = getProbeMuWorld(PROBE_TIME_SCALE);

export const NEPTUNE_GROUP_QUATERNION = new Quaternion().setFromAxisAngle(
  new Vector3(0, 0, 1),
  NEPTUNE_AXIAL_TILT_RAD,
);
const NEPTUNE_INV_TILT = NEPTUNE_GROUP_QUATERNION.clone().invert();
const _surfaceDirection = new Vector3();

export function getNeptuneSurfaceRadius(
  directionWorld: Vector3,
): number {
  const length = directionWorld.length();
  if (length === 0) {
    return NEPTUNE_RADIUS_WORLD;
  }
  _surfaceDirection
    .copy(directionWorld)
    .divideScalar(length)
    .applyQuaternion(NEPTUNE_INV_TILT);
  const equatorial =
    _surfaceDirection.x * _surfaceDirection.x +
    _surfaceDirection.z * _surfaceDirection.z;
  const polar = _surfaceDirection.y * _surfaceDirection.y;
  return (
    1 /
    Math.sqrt(
      equatorial /
        (NEPTUNE_RADIUS_WORLD * NEPTUNE_RADIUS_WORLD) +
        polar /
          (NEPTUNE_POLAR_RADIUS_WORLD * NEPTUNE_POLAR_RADIUS_WORLD),
    )
  );
}

export const SUN_POSITION = new Vector3(760, 120, 360);
export const SUN_DIRECTION = SUN_POSITION.clone().normalize();

const ADAMS_RING_RADIUS_RN = 2.54;

export interface AdamsArcDefinition {
  id: string;
  name: string;
  centerRad: number;
  halfWidthRad: number;
  boulderShare: number;
  brightness: number;
}

export const ADAMS_ARCS: readonly AdamsArcDefinition[] = [
  {
    id: "fraternite",
    name: "Fraternité",
    centerRad: 0,
    halfWidthRad: 0.095,
    boulderShare: 0.4,
    brightness: 1.0,
  },
  {
    id: "egalite",
    name: "Égalité",
    centerRad: 0.24,
    halfWidthRad: 0.048,
    boulderShare: 0.26,
    brightness: 0.88,
  },
  {
    id: "liberte",
    name: "Liberté",
    centerRad: 0.41,
    halfWidthRad: 0.036,
    boulderShare: 0.2,
    brightness: 0.76,
  },
  {
    id: "courage",
    name: "Courage",
    centerRad: 0.57,
    halfWidthRad: 0.02,
    boulderShare: 0.14,
    brightness: 0.58,
  },
] as const;

export const ADAMS_RING_RADIUS_WORLD =
  ADAMS_RING_RADIUS_RN * NEPTUNE_RADIUS_WORLD;
export const ADAMS_BOULDER_COUNT = 180;
export const NEPTUNE_POLAR_RADIUS_RATIO =
  NEPTUNE_POLAR_RADIUS_WORLD / NEPTUNE_RADIUS_WORLD;

const TRITON_ORBIT_QUATERNION = new Quaternion()
  .setFromAxisAngle(new Vector3(1, 0, 0), TRITON_ORBIT_INCLINATION_RAD)
  .premultiply(NEPTUNE_GROUP_QUATERNION);

export const TRITON_ORBIT_NORMAL = new Vector3(0, 1, 0)
  .applyQuaternion(TRITON_ORBIT_QUATERNION)
  .normalize();

export function computeTritonPosition3D(
  daysSinceJ2000: number,
  target = new Vector3(),
): Vector3 {
  const angularRate =
    (Math.PI * 2) / Math.abs(TRITON_ORBIT_PERIOD_S);
  const angle = -0.32 - angularRate * daysSinceJ2000 * 86_400;
  return getTritonOrbitPositionAtAngle(angle, target);
}

export function getTritonOrbitPositionAtAngle(
  angleRad: number,
  target = new Vector3(),
): Vector3 {
  const orbitRadius = TRITON_SEMI_MAJOR_AXIS_WORLD;
  return target
    .set(
      Math.cos(angleRad) * orbitRadius,
      0,
      Math.sin(angleRad) * orbitRadius,
    )
    .applyQuaternion(TRITON_ORBIT_QUATERNION);
}

export function computeMagneticFluxAtProbe(
  probeWorldPos: Vector3,
  neptuneGroup: Group,
  planetRadius: number,
): number {
  _probeLocal.copy(probeWorldPos);
  neptuneGroup.worldToLocal(_probeLocal).divideScalar(planetRadius);

  _probeLocal.sub(MAGNETIC_DIPOLE_OFFSET_CPU);
  const rDipole = Math.max(_probeLocal.length(), 0.45);
  const invR3 = 1.0 / (rDipole * rDipole * rDipole);

  const magY =
    (_probeLocal.y * MAGNETIC_TILT_COS -
      _probeLocal.z * MAGNETIC_TILT_SIN) /
    rDipole;
  const polarFactor = Math.sqrt(1.0 + 3.0 * magY * magY);

  return clampNumber(invR3 * polarFactor * 0.85, 0, 1);
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
