import { CatmullRomCurve3, Vector3 } from "three";
import {
  ADAMS_RING_RADIUS_WORLD,
  KM_PER_UNIT,
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_RADIUS_WORLD,
  TRITON_RADIUS_WORLD,
  computeTritonPosition3D,
} from "@/math/neptuneConstants";
import { resonanceClock } from "@/math/resonanceClock";
import {
  J2000_EPOCH_MS,
  MS_PER_DAY,
  VOYAGER_FLYBY_START_EPOCH_MS,
} from "@/math/simClock";

export type VoyagerTargetKey =
  | "NEPTUNE"
  | "ADAMS_ARCS"
  | "NEPTUNE_CRESCENT"
  | "TRITON";

export interface VoyagerMilestone {
  id: string;
  t: number;
  utc: string;
  title: string;
  detail: string;
  targetKey: VoyagerTargetKey;
  targetOffset: readonly [number, number, number];
  instrument: string;
  defaultFov: number;
  relSpeedKms: number;
}

export const VOYAGER_MILESTONES: readonly VoyagerMilestone[] = [
  {
    id: "approach",
    t: 0.08,
    utc: "1989-08-25 00:30 UTC",
    title: "Aproximación: Gran Mancha Oscura y Scooter",
    detail:
      "Descubrimiento de la Gran Mancha Oscura, nubes cirros de metano y 6 nuevas lunas.",
    targetKey: "NEPTUNE",
    targetOffset: [0, -0.25, 0],
    instrument: "ISS-NAC | GREEN+BLUE",
    defaultFov: 14,
    relSpeedKms: 21.4,
  },
  {
    id: "ring_inbound",
    t: 0.3,
    utc: "1989-08-25 02:53 UTC",
    title: "Cruce Entrante del Plano de Anillos",
    detail:
      "Paso a 85.300 km del centro. El instrumento PWS registra cientos de impactos de micropolvo por segundo cerca de los arcos del Anillo Adams.",
    targetKey: "ADAMS_ARCS",
    targetOffset: [0, 0, 0],
    instrument: "ISS-WAC | CLEAR",
    defaultFov: 32,
    relSpeedKms: 24.8,
  },
  {
    id: "periapsis",
    t: 0.48,
    utc: "1989-08-25 03:56 UTC",
    title: "Periapsis Polar Norte (4.950 km)",
    detail:
      "Máxima aproximación a 27,1 km/s rozando las nubes polares. Detección del dipolo magnético inclinado 47° y desplazado 0,55 R_N.",
    targetKey: "NEPTUNE",
    targetOffset: [0, 0.85, 0],
    instrument: "ISS-WAC | VIOLET",
    defaultFov: 36,
    relSpeedKms: 27.1,
  },
  {
    id: "ring_outbound",
    t: 0.65,
    utc: "1989-08-25 05:14 UTC",
    title: "Cruce Saliente y Contraluz del Anillo Adams",
    detail:
      "Observación a alto ángulo de fase: los arcos Liberté, Égalité, Fraternité y Courage brillan por dispersión frontal.",
    targetKey: "NEPTUNE_CRESCENT",
    targetOffset: [0, 0, 0],
    instrument: "ISS-WAC | CLEAR (HIGH PHASE)",
    defaultFov: 30,
    relSpeedKms: 23.6,
  },
  {
    id: "triton_flyby",
    t: 0.88,
    utc: "1989-08-25 09:10 UTC",
    title: "Sobrevuelo a Tritón (39.800 km)",
    detail:
      "Retrato del casquete polar rosado de nitrógeno, terreno tipo melón y géiseres criovolcánicos activos en órbita retrógrada.",
    targetKey: "TRITON",
    targetOffset: [0, -0.35, 0],
    instrument: "ISS-NAC | ORANGE+GREEN",
    defaultFov: 12,
    relSpeedKms: 17.9,
  },
];

export const VOYAGER_TRITON_ENCOUNTER_PROGRESS = 0.88;
const VOYAGER_TRITON_ENCOUNTER_MINUTES = 550;
const VOYAGER_TRITON_ENCOUNTER_EPOCH_MS =
  VOYAGER_FLYBY_START_EPOCH_MS +
  VOYAGER_TRITON_ENCOUNTER_MINUTES * 60_000;
export const VOYAGER_TRITON_FLYBY_DISTANCE_KM = 39_800;
export const VOYAGER_TRITON_FLYBY_DISTANCE_WORLD =
  VOYAGER_TRITON_FLYBY_DISTANCE_KM / KM_PER_UNIT;
export const VOYAGER_BASE_SPEED = 0.028;
export const VOYAGER_DUST_CROSSINGS = [0.3, 0.65] as const;
export const VOYAGER_MISSION_END_LABEL = "10:30 UTC · 25 AGO 1989";
export const voyagerRuntime = {
  progress: 0.08,
};

const LOCAL_CONTROL_POINTS = [
  [-105, 55, -35],
  [-62, 38, -22],
  [-30, 24, -22],
  [30, 0, -17],
  [22, 6, 4],
  [0, 11.83, 0],
  [-14, 9, 8],
  [-38, 0, 18],
  [-38, -5, 24],
] as const;

const controlPoints = LOCAL_CONTROL_POINTS.map(([x, y, z]) =>
  new Vector3(x, y, z).applyQuaternion(NEPTUNE_GROUP_QUATERNION),
);

const tritonEncounter = computeTritonPosition3D(
  (VOYAGER_TRITON_ENCOUNTER_EPOCH_MS - J2000_EPOCH_MS) / MS_PER_DAY,
);
const outboundControl = controlPoints[7];
const encounterDirection = tritonEncounter
  .clone()
  .sub(outboundControl)
  .normalize();
controlPoints.push(
  tritonEncounter
    .clone()
    .addScaledVector(
      encounterDirection,
      -VOYAGER_TRITON_FLYBY_DISTANCE_WORLD,
    ),
);
controlPoints.push(
  new Vector3(-20, -15, 20).applyQuaternion(NEPTUNE_GROUP_QUATERNION),
);

export const VOYAGER_TRAJECTORY = new CatmullRomCurve3(
  controlPoints,
  false,
  "centripetal",
  0.5,
);
VOYAGER_TRAJECTORY.arcLengthDivisions = 2000;
VOYAGER_TRAJECTORY.updateArcLengths();

const MILESTONE_CONTROL_INDICES = [1, 3, 5, 7, 9] as const;

const trajectoryLengths = VOYAGER_TRAJECTORY.getLengths(2000);
const trajectoryTotalLength = trajectoryLengths[trajectoryLengths.length - 1];

function arcFractionAtParameter(parameter: number): number {
  const scaled = Math.max(0, Math.min(1, parameter)) * 2000;
  const index = Math.floor(scaled);
  const fraction = scaled - index;
  const current = trajectoryLengths[index] ?? 0;
  const next = trajectoryLengths[Math.min(2000, index + 1)] ?? current;
  return (current + (next - current) * fraction) / trajectoryTotalLength;
}

const progressToArcAnchors = [
  { progress: 0, arc: 0 },
  ...VOYAGER_MILESTONES.map((milestone, index) => ({
    progress: milestone.t,
    arc: arcFractionAtParameter(
      MILESTONE_CONTROL_INDICES[index] / (controlPoints.length - 1),
    ),
  })),
  { progress: 1, arc: 1 },
];

const tangentPointA = new Vector3();
const tangentPointB = new Vector3();

export function getVoyagerArc(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  for (let index = 0; index < progressToArcAnchors.length - 1; index += 1) {
    const current = progressToArcAnchors[index];
    const next = progressToArcAnchors[index + 1];
    if (clamped <= next.progress) {
      const span = next.progress - current.progress;
      const blend = span > 0 ? (clamped - current.progress) / span : 0;
      return current.arc + (next.arc - current.arc) * blend;
    }
  }
  return 1;
}

export function getVoyagerPosition(
  progress: number,
  target = new Vector3(),
): Vector3 {
  return VOYAGER_TRAJECTORY.getPointAt(getVoyagerArc(progress), target);
}

export function getVoyagerTangent(
  progress: number,
  target = new Vector3(),
): Vector3 {
  const arc = getVoyagerArc(progress);
  const delta = 0.0005;
  const before = Math.max(0, arc - delta);
  const after = Math.min(1, arc + delta);
  VOYAGER_TRAJECTORY.getPointAt(before, tangentPointA);
  VOYAGER_TRAJECTORY.getPointAt(after, tangentPointB);
  return target.subVectors(tangentPointB, tangentPointA).normalize();
}

export function getVoyagerMilestoneAtProgress(
  progress: number,
): VoyagerMilestone {
  let current = VOYAGER_MILESTONES[0];
  for (const milestone of VOYAGER_MILESTONES) {
    if (progress + 1e-6 >= milestone.t) {
      current = milestone;
    }
  }
  return current;
}

export function getVoyagerNextMilestone(
  progress: number,
): VoyagerMilestone {
  const current = getVoyagerMilestoneAtProgress(progress);
  const index = VOYAGER_MILESTONES.indexOf(current);
  return VOYAGER_MILESTONES[
    Math.min(index + 1, VOYAGER_MILESTONES.length - 1)
  ];
}

export function getVoyagerMilestoneById(
  id: string | null,
): VoyagerMilestone | null {
  if (!id) {
    return null;
  }
  return VOYAGER_MILESTONES.find((milestone) => milestone.id === id) ?? null;
}

const TIME_ANCHORS = [
  { progress: 0, minutes: 0 },
  { progress: 0.08, minutes: 30 },
  { progress: 0.3, minutes: 173 },
  { progress: 0.48, minutes: 236 },
  { progress: 0.65, minutes: 314 },
  {
    progress: VOYAGER_TRITON_ENCOUNTER_PROGRESS,
    minutes: VOYAGER_TRITON_ENCOUNTER_MINUTES,
  },
  { progress: 1, minutes: 630 },
] as const;

export function getVoyagerMissionMinutes(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  for (let index = 0; index < TIME_ANCHORS.length - 1; index += 1) {
    const current = TIME_ANCHORS[index];
    const next = TIME_ANCHORS[index + 1];
    if (clamped <= next.progress) {
      const span = next.progress - current.progress;
      const blend = span > 0 ? (clamped - current.progress) / span : 0;
      return current.minutes + (next.minutes - current.minutes) * blend;
    }
  }
  return TIME_ANCHORS[TIME_ANCHORS.length - 1].minutes;
}

export function getVoyagerEpochMs(progress: number): number {
  return (
    VOYAGER_FLYBY_START_EPOCH_MS +
    getVoyagerMissionMinutes(progress) * 60_000
  );
}

export function shouldSyncVoyagerProgress(
  progress: number,
  lastWrittenProgress: number,
  elapsedSeconds: number,
  lastStoreSyncSeconds: number,
  isPlaying: boolean,
): boolean {
  return (
    Math.abs(progress - lastWrittenProgress) > 1e-6 &&
    (!isPlaying ||
      progress >= 1 ||
      elapsedSeconds - lastStoreSyncSeconds >= 0.1)
  );
}

export function advanceVoyagerProgress(
  progress: number,
  speed: number,
  deltaSeconds: number,
): number {
  return Math.min(
    1,
    progress + speed * Math.min(deltaSeconds, 0.1),
  );
}

export function formatVoyagerScet(progress: number): string {
  const totalSeconds = Math.round(getVoyagerMissionMinutes(progress) * 60);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatVoyagerMilestoneTime(utc: string): string {
  const match = /\s(\d{2}:\d{2})\s/.exec(utc);
  return match ? match[1] : utc;
}

export function getVoyagerTargetPosition(
  targetKey: VoyagerTargetKey,
  targetOffset: readonly [number, number, number],
  tritonPosition: Vector3,
  target = new Vector3(),
): Vector3 {
  if (targetKey === "TRITON") {
    target.copy(tritonPosition);
    target.x += targetOffset[0] * TRITON_RADIUS_WORLD;
    target.y += targetOffset[1] * TRITON_RADIUS_WORLD;
    target.z += targetOffset[2] * TRITON_RADIUS_WORLD;
    return target;
  }

  if (targetKey === "ADAMS_ARCS") {
    const angle = resonanceClock.arcPhaseRad + 0.285;
    return target
      .set(
        Math.cos(angle) * ADAMS_RING_RADIUS_WORLD +
          targetOffset[0] * NEPTUNE_RADIUS_WORLD,
        targetOffset[1] * NEPTUNE_RADIUS_WORLD,
        Math.sin(angle) * ADAMS_RING_RADIUS_WORLD +
          targetOffset[2] * NEPTUNE_RADIUS_WORLD,
      )
      .applyQuaternion(NEPTUNE_GROUP_QUATERNION);
  }

  return target
    .set(
      targetOffset[0] * NEPTUNE_RADIUS_WORLD,
      targetOffset[1] * NEPTUNE_RADIUS_WORLD,
      targetOffset[2] * NEPTUNE_RADIUS_WORLD,
    )
    .applyQuaternion(NEPTUNE_GROUP_QUATERNION);
}
