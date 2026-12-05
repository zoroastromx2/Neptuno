export interface StarTrackerEntry {
  occulted: boolean;
  coneAngleDeg: number;
}

export interface StarTrackerTelemetry {
  entries: Record<string, StarTrackerEntry>;
  activeStarId: string | null;
  updatedAtMs: number;
}

export const starTrackerTelemetry: StarTrackerTelemetry = {
  entries: {},
  activeStarId: null,
  updatedAtMs: 0,
};
