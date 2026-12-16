import { Group, Matrix4, Quaternion, Vector3 } from "three";

export const DEG2RAD = Math.PI / 180;

export const NEPTUNE_EQ_RADIUS_KM = 24764;
export const NEPTUNE_POLAR_RADIUS_KM = 24341;
export const NEPTUNE_RADIUS_WORLD = 10;
export const KM_PER_UNIT = NEPTUNE_EQ_RADIUS_KM / NEPTUNE_RADIUS_WORLD;
export const NEPTUNE_POLAR_RADIUS_WORLD =
  NEPTUNE_RADIUS_WORLD * (NEPTUNE_POLAR_RADIUS_KM / NEPTUNE_EQ_RADIUS_KM);
export const NEPTUNE_OBLATENESS =
  1 - NEPTUNE_POLAR_RADIUS_WORLD / NEPTUNE_RADIUS_WORLD;
export const NEPTUNE_AXIAL_TILT_DEG = 28.32;
export const NEPTUNE_AXIAL_TILT_RAD = NEPTUNE_AXIAL_TILT_DEG * DEG2RAD;
export const NEPTUNE_ROTATION_PERIOD_H = 16.11;
export const NEPTUNE_ROTATION_PERIOD_S = NEPTUNE_ROTATION_PERIOD_H * 3600;
export const NEPTUNE_MU_KM3_S2 = 6.835e6;

export const MAGNETIC_DIPOLE_TILT_DEG = 47;
export const MAGNETIC_DIPOLE_TILT_RAD = MAGNETIC_DIPOLE_TILT_DEG * DEG2RAD;
export const MAGNETIC_DIPOLE_OFFSET_RN = 0.55;
export const MAGNETIC_DIPOLE_OFFSET_WORLD =
  MAGNETIC_DIPOLE_OFFSET_RN * NEPTUNE_RADIUS_WORLD;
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

const MAGNETIC_AXIS_LOCAL_VECTOR = new Vector3(
  Math.sin(MAGNETIC_DIPOLE_TILT_RAD),
  Math.cos(MAGNETIC_DIPOLE_TILT_RAD),
  0,
).normalize();

export const MAGNETIC_AXIS_LOCAL = MAGNETIC_AXIS_LOCAL_VECTOR.clone();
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
export const TRITON_MU_KM3_S2 = 1.427e3;

export const SIM_ORBIT_BOOST = 180;
export const NEPTUNE_MU_WORLD =
  (NEPTUNE_MU_KM3_S2 / KM_PER_UNIT ** 3) * SIM_ORBIT_BOOST ** 2;
export const TRITON_MU_WORLD =
  (TRITON_MU_KM3_S2 / KM_PER_UNIT ** 3) * SIM_ORBIT_BOOST ** 2;
export const TRITON_ORBIT_PERIOD_WORLD_S =
  Math.abs(TRITON_ORBIT_PERIOD_S) / SIM_ORBIT_BOOST;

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

const NEPTUNE_MAGNETIC_FRAME = new Group();
NEPTUNE_MAGNETIC_FRAME.quaternion.copy(NEPTUNE_GROUP_QUATERNION);
NEPTUNE_MAGNETIC_FRAME.updateMatrixWorld(true);

export const SUN_POSITION = new Vector3(760, 120, 360);
export const SUN_DIRECTION = SUN_POSITION.clone().normalize();

export interface RingDefinition {
  id: string;
  name: string;
  radiusRn: number;
  widthRn: number;
  opacity: number;
}

export const RING_DEFINITIONS: readonly RingDefinition[] = [
  { id: "galle", name: "Galle", radiusRn: 1.69, widthRn: 0.025, opacity: 0.34 },
  {
    id: "le-verrier",
    name: "Le Verrier",
    radiusRn: 2.15,
    widthRn: 0.018,
    opacity: 0.56,
  },
  {
    id: "lassell",
    name: "Lassell",
    radiusRn: 2.24,
    widthRn: 0.09,
    opacity: 0.22,
  },
  {
    id: "arago",
    name: "Arago",
    radiusRn: 2.33,
    widthRn: 0.016,
    opacity: 0.62,
  },
  {
    id: "adams",
    name: "Adams",
    radiusRn: 2.54,
    widthRn: 0.045,
    opacity: 0.7,
  },
] as const;

export interface AdamsArcDefinition {
  id: string;
  name: string;
  centerRad: number;
  widthRad: number;
}

export const ADAMS_ARCS: readonly AdamsArcDefinition[] = [
  { id: "liberte", name: "Liberté", centerRad: 2.45, widthRad: 0.022 },
  { id: "egalite", name: "Égalité", centerRad: 2.61, widthRad: 0.029 },
  { id: "fraternite", name: "Fraternité", centerRad: 2.78, widthRad: 0.027 },
  { id: "courage", name: "Courage", centerRad: 2.95, widthRad: 0.021 },
] as const;

export const ADAMS_RING_RADIUS_WORLD =
  RING_DEFINITIONS[RING_DEFINITIONS.length - 1].radiusRn * NEPTUNE_RADIUS_WORLD;
export const ADAMS_ARC_ANGULAR_SPEED = 0.085;
export const NEPTUNE_POLAR_RADIUS_RATIO =
  NEPTUNE_POLAR_RADIUS_WORLD / NEPTUNE_RADIUS_WORLD;
export const RING_OUTER_RADIUS_WORLD = 2.72 * NEPTUNE_RADIUS_WORLD;
export const RING_INNER_RADIUS_WORLD = 1.58 * NEPTUNE_RADIUS_WORLD;

export const PROBE_START_ANGLE_RAD = 2.61;
export const PROBE_START_RADIUS_WORLD = 28.2;
export const PROBE_START_HEIGHT_WORLD = 0.7;

const TRITON_ORBIT_QUATERNION = new Quaternion()
  .setFromAxisAngle(new Vector3(1, 0, 0), TRITON_ORBIT_INCLINATION_RAD)
  .premultiply(NEPTUNE_GROUP_QUATERNION);

export const TRITON_ORBIT_NORMAL = new Vector3(0, 1, 0)
  .applyQuaternion(TRITON_ORBIT_QUATERNION)
  .normalize();

export function getTritonOrbitPosition(
  elapsedSimSeconds: number,
  target = new Vector3(),
): Vector3 {
  const angularRate =
    (Math.PI * 2) / TRITON_ORBIT_PERIOD_WORLD_S;
  const angle = -0.32 - angularRate * elapsedSimSeconds;
  return getTritonOrbitPositionAtAngle(angle, target);
}

export function getTritonOrbitPositionFromDays(
  daysSinceJ2000: number,
  target = new Vector3(),
): Vector3 {
  return getTritonOrbitPosition(
    (daysSinceJ2000 * 86_400) / SIM_ORBIT_BOOST,
    target,
  );
}

export function computeTritonPosition3D(
  daysSinceJ2000: number,
  target = new Vector3(),
): Vector3 {
  return getTritonOrbitPositionFromDays(
    daysSinceJ2000,
    target,
  );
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

export function getKeplerianSpeed(radiusWorld: number): number {
  return Math.sqrt(NEPTUNE_MU_WORLD / Math.max(radiusWorld, 0.001));
}

export function getProbeStartState(): {
  position: Vector3;
  velocity: Vector3;
  quaternion: Quaternion;
} {
  const equatorialPosition = new Vector3(
    Math.cos(PROBE_START_ANGLE_RAD) * PROBE_START_RADIUS_WORLD,
    PROBE_START_HEIGHT_WORLD,
    Math.sin(PROBE_START_ANGLE_RAD) * PROBE_START_RADIUS_WORLD,
  );
  const position = equatorialPosition
    .clone()
    .applyQuaternion(NEPTUNE_GROUP_QUATERNION);
  const tangent = new Vector3(
    Math.sin(PROBE_START_ANGLE_RAD),
    0,
    -Math.cos(PROBE_START_ANGLE_RAD),
  )
    .normalize()
    .applyQuaternion(NEPTUNE_GROUP_QUATERNION);
  const speed = getKeplerianSpeed(position.length());
  const velocity = tangent.clone().multiplyScalar(speed);
  const forward = tangent.clone();
  const up = new Vector3(0, 1, 0);
  const quaternion = new Quaternion().setFromRotationMatrix(
    new Matrix4().lookAt(position, position.clone().add(forward), up),
  );
  return { position, velocity, quaternion };
}

export function localizeToNeptuneFrame(
  worldPosition: Vector3,
  target = new Vector3(),
): Vector3 {
  return target
    .copy(worldPosition)
    .applyQuaternion(NEPTUNE_GROUP_QUATERNION.clone().invert());
}

export function magneticFluxAt(
  worldPosition: Vector3,
  _targetAxis?: Vector3,
): number {
  return (
    computeMagneticFluxAtProbe(
      worldPosition,
      NEPTUNE_MAGNETIC_FRAME,
      NEPTUNE_RADIUS_WORLD,
    ) * MAGNETIC_EQUATORIAL_FIELD_NT
  );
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
