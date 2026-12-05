export const J2000_EPOCH_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
export const MS_PER_DAY = 86_400_000;

export interface SimClockState {
  epochMs: number;
  daysSinceJ2000: number;
  shaderTimeSec: number;
  lastDeltaSimDays: number;
}

export const simClock: SimClockState = {
  epochMs: J2000_EPOCH_MS,
  daysSinceJ2000: 0,
  shaderTimeSec: 0,
  lastDeltaSimDays: 0,
};

export function setSimClockEpoch(epochMs: number): void {
  simClock.epochMs = epochMs;
  simClock.daysSinceJ2000 = (epochMs - J2000_EPOCH_MS) / MS_PER_DAY;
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
  { value: 3_600, label: "1 h/s" },
  { value: 21_600, label: "6 h/s" },
  { value: 86_400, label: "1 día/s" },
  { value: 2_592_000, label: "30 d/s" },
  { value: 31_557_600, label: "1 año/s" },
] as const;

export const TIME_JUMP_EPOCHS = {
  voyager1989: Date.UTC(1989, 7, 25, 3, 56, 0),
  neptuneDiscovery: Date.UTC(1846, 8, 23, 23, 0, 0),
  j2000: J2000_EPOCH_MS,
} as const;

export const VOYAGER_FLYBY_START_EPOCH_MS = Date.UTC(
  1989,
  7,
  25,
  0,
  0,
  0,
);

export interface TimeJumpPreset {
  id: string;
  label: string;
  epochMs: number;
}

export const HISTORICAL_TIME_JUMPS: readonly TimeJumpPreset[] = [
  {
    id: "voyager1989",
    label: "Voyager 2 · Periapsis 1989",
    epochMs: TIME_JUMP_EPOCHS.voyager1989,
  },
  {
    id: "neptuneDiscovery",
    label: "Descubrimiento · 1846",
    epochMs: TIME_JUMP_EPOCHS.neptuneDiscovery,
  },
  {
    id: "j2000",
    label: "Época J2000",
    epochMs: TIME_JUMP_EPOCHS.j2000,
  },
] as const;
