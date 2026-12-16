export const J2000_EPOCH_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
export const MS_PER_DAY = 86_400_000;

export interface SimClockState {
  epochMs: number;
  daysSinceJ2000: number;
  shaderTimeSec: number;
}

export const simClock: SimClockState = {
  epochMs: J2000_EPOCH_MS,
  daysSinceJ2000: 0,
  shaderTimeSec: 0,
};

export function setSimClockEpoch(epochMs: number): void {
  simClock.epochMs = epochMs;
  simClock.daysSinceJ2000 = (epochMs - J2000_EPOCH_MS) / MS_PER_DAY;
}

export function syncInitialSimClock(
  timeWarpVersion: number,
  nowMs = Date.now(),
): void {
  if (timeWarpVersion === 0) {
    setSimClockEpoch(nowMs);
  }
}

export interface SimRatePreset {
  value: number;
  label: string;
}

export const SIM_RATE_PRESETS: readonly SimRatePreset[] = [
  { value: -31_557_600, label: "−1 año/s" },
  { value: -2_592_000, label: "−30 d/s" },
  { value: -86_400, label: "−1 d/s" },
  { value: -3_600, label: "−1 h/s" },
  { value: 1, label: "1 s/s" },
  { value: 60, label: "1 min/s" },
  { value: 180, label: "3 min/s" },
  { value: 300, label: "5 min/s" },
  { value: 1_800, label: "30 min/s" },
  { value: 3_600, label: "1 h/s" },
  { value: 21_600, label: "6 h/s" },
  { value: 86_400, label: "1 día/s" },
  { value: 2_592_000, label: "30 d/s" },
  { value: 31_557_600, label: "1 año/s" },
] as const;

export function formatSimRateLabel(rateSecPerSec: number): string {
  return (
    SIM_RATE_PRESETS.find((item) => item.value === rateSecPerSec)
      ?.label ?? `${rateSecPerSec.toFixed(2)} s/s`
  );
}

export const VOYAGER_FLYBY_START_EPOCH_MS = Date.UTC(
  1989,
  7,
  25,
  0,
  0,
  0,
);
