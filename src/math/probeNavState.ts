export interface ProjectedMarker {
  xPct: number;
  yPct: number;
  inFront: boolean;
  onScreen: boolean;
  edgeAngleDeg: number;
}

export interface ProbeNavRuntimeState {
  prograde: ProjectedMarker;
  retrograde: ProjectedMarker;
  speedKms: number;
  circularSpeedKms: number;
  radialSpeedKms: number;
  altitudeKm: number;
  magneticFlux: number;
  autoStabilize: boolean;
  stabilizerFiring: boolean;
  manualThrustLevel: number;
}

function createEmptyMarker(): ProjectedMarker {
  return {
    xPct: 50,
    yPct: 50,
    inFront: false,
    onScreen: false,
    edgeAngleDeg: 0,
  };
}

export const probeNavState: ProbeNavRuntimeState = {
  prograde: createEmptyMarker(),
  retrograde: createEmptyMarker(),
  speedKms: 0,
  circularSpeedKms: 0,
  radialSpeedKms: 0,
  altitudeKm: 0,
  magneticFlux: 0,
  autoStabilize: false,
  stabilizerFiring: false,
  manualThrustLevel: 0,
};
