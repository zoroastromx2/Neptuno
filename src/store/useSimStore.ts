import { create } from "zustand";
import {
  VOYAGER_BASE_SPEED,
  VOYAGER_MILESTONES,
} from "@/data/voyager1989Mission";

export type CameraMode =
  | "ORBIT"
  | "TRITON"
  | "PILOT_PROBE"
  | "VOYAGER_1989";

export type ColorPalette = "TRUE_COLOR" | "VOYAGER_ENHANCED";
export type VoyagerLensMode = "WAC" | "NAC";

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
  voyagerProgress: number;
  voyagerPlaying: boolean;
  voyagerSpeed: number;
  voyagerOpticalView: boolean;
  voyagerLensMode: VoyagerLensMode;
  voyagerVidiconFilter: boolean;
  activeMilestoneId: string | null;
  setCameraMode: (mode: CameraMode) => void;
  setColorPalette: (palette: ColorPalette) => void;
  setTimeScale: (timeScale: number) => void;
  setAudioEnabled: (enabled: boolean) => void;
  setMasterVolume: (volume: number) => void;
  updateProbeTelemetry: (telemetry: Partial<ProbeTelemetry>) => void;
  setVoyagerProgress: (progress: number) => void;
  setVoyagerPlaying: (playing: boolean) => void;
  setVoyagerSpeed: (speed: number) => void;
  setActiveMilestoneId: (id: string | null) => void;
  jumpToMilestone: (id: string) => void;
  toggleVoyagerOpticalView: () => void;
  toggleVoyagerLens: () => void;
  toggleVoyagerVidicon: () => void;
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
  voyagerProgress: 0.08,
  voyagerPlaying: true,
  voyagerSpeed: VOYAGER_BASE_SPEED,
  voyagerOpticalView: false,
  voyagerLensMode: "WAC",
  voyagerVidiconFilter: true,
  activeMilestoneId: "approach",
  setCameraMode: (cameraMode) =>
    set((state) =>
      cameraMode === "VOYAGER_1989" &&
      state.cameraMode !== "VOYAGER_1989"
        ? {
            cameraMode,
            voyagerProgress: 0.08,
            voyagerPlaying: true,
            voyagerOpticalView: false,
            activeMilestoneId: "approach",
          }
        : { cameraMode },
    ),
  setColorPalette: (colorPalette) => set({ colorPalette }),
  setTimeScale: (timeScale) => set({ timeScale }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setMasterVolume: (masterVolume) =>
    set({ masterVolume: Math.min(1, Math.max(0, masterVolume)) }),
  updateProbeTelemetry: (telemetry) =>
    set((state) => ({
      probeTelemetry: { ...state.probeTelemetry, ...telemetry },
    })),
  setVoyagerProgress: (voyagerProgress) =>
    set({
      voyagerProgress: Math.max(0, Math.min(1, voyagerProgress)),
    }),
  setVoyagerPlaying: (voyagerPlaying) => set({ voyagerPlaying }),
  setVoyagerSpeed: (voyagerSpeed) =>
    set({ voyagerSpeed: Math.max(0.001, Math.min(0.3, voyagerSpeed)) }),
  setActiveMilestoneId: (activeMilestoneId) => set({ activeMilestoneId }),
  jumpToMilestone: (id) => {
    const milestone = VOYAGER_MILESTONES.find(
      (candidate) => candidate.id === id,
    );
    if (!milestone) {
      return;
    }
    set({
      voyagerProgress: milestone.t,
      activeMilestoneId: milestone.id,
      voyagerPlaying: false,
    });
  },
  toggleVoyagerOpticalView: () =>
    set((state) => ({
      voyagerOpticalView: !state.voyagerOpticalView,
    })),
  toggleVoyagerLens: () =>
    set((state) => ({
      voyagerLensMode:
        state.voyagerLensMode === "WAC" ? "NAC" : "WAC",
    })),
  toggleVoyagerVidicon: () =>
    set((state) => ({
      voyagerVidiconFilter: !state.voyagerVidiconFilter,
    })),
}));
