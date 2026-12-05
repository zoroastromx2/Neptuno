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
export type RenderBackendType =
  | "WebGPU"
  | "WebGL2 (Fallback)"
  | "Initializing";
export type AudioCtxStatus =
  | "uninitialized"
  | "suspended"
  | "running"
  | "closed";

export interface DiagnosticsSnapshot {
  backend: RenderBackendType;
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  rapierTotalBodies: number;
  rapierActiveBodies: number;
  rapierColliders: number;
  audioState: AudioCtxStatus;
  audioSampleRate: number;
  audioActiveVoices: number;
}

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
  showInnerMoons: boolean;
  showOuterMoons: boolean;
  showMoonOrbits: boolean;
  showMoonLabels: boolean;
  selectedMoonId: string | null;
  outerMoonSpeedMultiplier: number;
  diagnosticsOpen: boolean;
  diagnostics: DiagnosticsSnapshot;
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
  toggleInnerMoons: () => void;
  toggleOuterMoons: () => void;
  toggleMoonOrbits: () => void;
  toggleMoonLabels: () => void;
  selectMoon: (id: string | null) => void;
  clearMoonFocus: () => void;
  toggleDiagnostics: () => void;
  updateRenderDiagnostics: (
    partial: Pick<
      DiagnosticsSnapshot,
      "backend" | "fps" | "frameTimeMs" | "drawCalls" | "triangles"
    >,
  ) => void;
  updatePhysicsDiagnostics: (
    partial: Pick<
      DiagnosticsSnapshot,
      | "rapierTotalBodies"
      | "rapierActiveBodies"
      | "rapierColliders"
    >,
  ) => void;
  updateAudioDiagnostics: (
    partial: Pick<
      DiagnosticsSnapshot,
      "audioState" | "audioSampleRate" | "audioActiveVoices"
    >,
  ) => void;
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
  showInnerMoons: true,
  showOuterMoons: true,
  showMoonOrbits: true,
  showMoonLabels: false,
  selectedMoonId: null,
  outerMoonSpeedMultiplier: 120,
  diagnosticsOpen: false,
  diagnostics: {
    backend: "Initializing",
    fps: 0,
    frameTimeMs: 0,
    drawCalls: 0,
    triangles: 0,
    rapierTotalBodies: 0,
    rapierActiveBodies: 0,
    rapierColliders: 0,
    audioState: "uninitialized",
    audioSampleRate: 0,
    audioActiveVoices: 0,
  },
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
            selectedMoonId: null,
          }
        : { cameraMode, selectedMoonId: null },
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
  toggleInnerMoons: () =>
    set((state) => ({
      showInnerMoons: !state.showInnerMoons,
    })),
  toggleOuterMoons: () =>
    set((state) => ({
      showOuterMoons: !state.showOuterMoons,
    })),
  toggleMoonOrbits: () =>
    set((state) => ({
      showMoonOrbits: !state.showMoonOrbits,
    })),
  toggleMoonLabels: () =>
    set((state) => ({
      showMoonLabels: !state.showMoonLabels,
    })),
  selectMoon: (id) =>
    set(
      id
        ? {
            selectedMoonId: id,
            cameraMode: id === "triton" ? "TRITON" : "ORBIT",
            voyagerOpticalView: false,
          }
        : {
            selectedMoonId: null,
            cameraMode: "ORBIT",
          },
    ),
  clearMoonFocus: () =>
    set({
      selectedMoonId: null,
      cameraMode: "ORBIT",
      voyagerOpticalView: false,
    }),
  toggleDiagnostics: () =>
    set((state) => ({
      diagnosticsOpen: !state.diagnosticsOpen,
    })),
  updateRenderDiagnostics: (partial) =>
    set((state) => ({
      diagnostics: { ...state.diagnostics, ...partial },
    })),
  updatePhysicsDiagnostics: (partial) =>
    set((state) => ({
      diagnostics: { ...state.diagnostics, ...partial },
    })),
  updateAudioDiagnostics: (partial) =>
    set((state) => ({
      diagnostics: { ...state.diagnostics, ...partial },
    })),
}));
