import { create } from "zustand";

export type CameraMode =
  | "ORBIT"
  | "TRITON"
  | "PILOT_PROBE"
  | "VOYAGER_1989";

export type ColorPalette = "TRUE_COLOR" | "VOYAGER_ENHANCED";

export interface ProbeTelemetry {
  altitudeKm: number;
  speedKms: number;
  thrusting: boolean;
  magneticFlux: number;
}

interface SimState {
  cameraMode: CameraMode;
  colorPalette: ColorPalette;
  timeScale: number;
  audioEnabled: boolean;
  masterVolume: number;
  probeTelemetry: ProbeTelemetry;
  setCameraMode: (mode: CameraMode) => void;
  setColorPalette: (palette: ColorPalette) => void;
  setTimeScale: (timeScale: number) => void;
  setAudioEnabled: (enabled: boolean) => void;
  setMasterVolume: (volume: number) => void;
  updateProbeTelemetry: (telemetry: Partial<ProbeTelemetry>) => void;
}

export const useSimStore = create<SimState>((set) => ({
  cameraMode: "ORBIT",
  colorPalette: "TRUE_COLOR",
  timeScale: 1,
  audioEnabled: false,
  masterVolume: 0.68,
  probeTelemetry: {
    altitudeKm: 0,
    speedKms: 0,
    thrusting: false,
    magneticFlux: 0,
  },
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setColorPalette: (colorPalette) => set({ colorPalette }),
  setTimeScale: (timeScale) => set({ timeScale }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setMasterVolume: (masterVolume) =>
    set({ masterVolume: Math.min(1, Math.max(0, masterVolume)) }),
  updateProbeTelemetry: (telemetry) =>
    set((state) => ({
      probeTelemetry: { ...state.probeTelemetry, ...telemetry },
    })),
}));
