import { getMoonById } from "@/data/neptuneMoonsCatalog";

const TWO_PI = Math.PI * 2;
const GALATEA_CATALOG = getMoonById("galatea");

export const GALATEA_RESONANCE_PERIOD_DAYS =
  GALATEA_CATALOG?.orbitalPeriodDays ?? 0.4287;

export const ADAMS_ORBIT_PERIOD_DAYS =
  GALATEA_RESONANCE_PERIOD_DAYS * (43 / 42);

export const FRATERNITE_CENTER_RAD = 0;

export interface ResonanceClockState {
  arcPhaseRad: number;
  galateaAngleRad: number;
  synodicDeltaRad: number;
  synodicDeltaDeg: number;
}

export const resonanceClock: ResonanceClockState = {
  arcPhaseRad: 0,
  galateaAngleRad: 0,
  synodicDeltaRad: 0,
  synodicDeltaDeg: 0,
};

export function wrapAngle(angleRad: number): number {
  return Math.atan2(Math.sin(angleRad), Math.cos(angleRad));
}

export function computeArcPhaseRad(daysSinceJ2000: number): number {
  return wrapAngle(
    (daysSinceJ2000 / ADAMS_ORBIT_PERIOD_DAYS) * TWO_PI,
  );
}

export function updateResonanceClock(daysSinceJ2000: number): void {
  const arcPhaseRad = computeArcPhaseRad(daysSinceJ2000);
  const galateaAngleRad =
    (daysSinceJ2000 / GALATEA_RESONANCE_PERIOD_DAYS) * TWO_PI;
  const synodicDeltaRad = wrapAngle(
    galateaAngleRad - arcPhaseRad,
  );

  resonanceClock.arcPhaseRad = arcPhaseRad;
  resonanceClock.galateaAngleRad = galateaAngleRad;
  resonanceClock.synodicDeltaRad = synodicDeltaRad;
  resonanceClock.synodicDeltaDeg = (synodicDeltaRad * 180) / Math.PI;
}
