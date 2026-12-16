import { create } from "zustand";
import { Vector3 } from "three";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  BRIGHT_STARS_BY_ID,
  equatorialToEclipticDir,
} from "@/data/brightStarsCatalog";
import {
  getNeptuneEphemerisEventById,
} from "@/data/neptuneEvents";
import {
  VOYAGER_BASE_SPEED,
  VOYAGER_MILESTONES,
  voyagerRuntime,
} from "@/data/voyager1989Mission";
import {
  buildEphemerisCameraPreset,
  buildTritonShadowCameraPreset,
  type CameraPresetRequest,
} from "@/math/ephemerisCamera";
import { PROBE_TIME_SCALE } from "@/math/neptuneConstants";
import {
  MS_PER_DAY,
  SIM_RATE_PRESETS,
  setSimClockEpoch,
  simClock,
} from "@/math/simClock";
import {
  findTritonEvent,
  type TritonEclipseEvent,
  type TritonEventKind,
} from "@/math/tritonEventFinder";

const lookAtScratch = new Vector3();
let cameraPresetSequence = 0;
let pilotReturnRateSecPerSec = 1;
let pilotReturnIsLiveRealTime = false;

function nextCameraPresetVersion(): number {
  cameraPresetSequence += 1;
  return cameraPresetSequence;
}

function getTritonEventTargetEpoch(
  event: TritonEclipseEvent,
): number {
  return event.kind === "TRANSIT_SHADOW"
    ? event.midEpochMs - 10 * 60_000
    : event.startEpochMs + 2 * 60_000;
}
const GRID_MODE_CYCLE: Record<
  CelestialGridMode,
  CelestialGridMode
> = {
  OFF: "ECLIPTIC",
  ECLIPTIC: "GALACTIC",
  GALACTIC: "BOTH",
  BOTH: "OFF",
};

export type CameraMode =
  | "ORBIT"
  | "TRITON"
  | "PILOT_PROBE"
  | "VOYAGER_1989";

export type ColorPalette = "TRUE_COLOR" | "VOYAGER_ENHANCED";
export type SkyExposureMode =
  | "AUTO"
  | "REALISTIC_DARK"
  | "DEEP_FIELD";
export type CelestialGridMode =
  | "OFF"
  | "ECLIPTIC"
  | "GALACTIC"
  | "BOTH";
export type LayerPreset =
  | "CINEMATIC"
  | "SCIENTIFIC"
  | "MINIMAL";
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
  skyExposureMode: SkyExposureMode;
  isPaused: boolean;
  isLiveRealTime: boolean;
  simRateSecPerSec: number;
  timeWarpVersion: number;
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
  showResonanceOverlay: boolean;
  showAuroras: boolean;
  showMethaneCirrus: boolean;
  showRings: boolean;
  showRingBoulders: boolean;
  layersPanelOpen: boolean;
  eventsPanelOpen: boolean;
  activeEphemerisId: string | null;
  lastFoundTritonEvent: TritonEclipseEvent | null;
  cameraPresetRequest: CameraPresetRequest | null;
  selectedMoonId: string | null;
  outerMoonSpeedMultiplier: number;
  diagnosticsOpen: boolean;
  photoMode: boolean;
  photoCaptureRequest: number;
  showConstellations: boolean;
  showGuideStars: boolean;
  showZodiacalLight: boolean;
  showAnamorphicFlare: boolean;
  celestialGridMode: CelestialGridMode;
  selectedGuideStarId: string | null;
  starLookTargetDir: [number, number, number] | null;
  diagnostics: DiagnosticsSnapshot;
  setCameraMode: (mode: CameraMode) => void;
  setColorPalette: (palette: ColorPalette) => void;
  setSkyExposureMode: (mode: SkyExposureMode) => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setSimRate: (rateSecPerSec: number) => void;
  stepSimRate: (direction: -1 | 1) => void;
  syncToLiveRealTime: () => void;
  jumpToEpochMs: (epochMs: number) => void;
  setOuterMoonSpeedMultiplier: (multiplier: number) => void;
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
  toggleResonanceOverlay: () => void;
  toggleAuroras: () => void;
  toggleMethaneCirrus: () => void;
  toggleRings: () => void;
  toggleRingBoulders: () => void;
  toggleLayersPanel: () => void;
  toggleEventsPanel: () => void;
  jumpToEphemerisEvent: (eventId: string) => void;
  searchAndJumpTritonEvent: (
    kind: TritonEventKind,
    direction: 1 | -1,
  ) => void;
  reframeLastTritonEvent: () => void;
  clearCameraPresetRequest: () => void;
  applyLayerPreset: (preset: LayerPreset) => void;
  selectMoon: (id: string | null) => void;
  clearMoonFocus: () => void;
  toggleDiagnostics: () => void;
  togglePhotoMode: () => void;
  requestPhotoCapture: () => void;
  toggleConstellations: () => void;
  toggleGuideStars: () => void;
  toggleZodiacalLight: () => void;
  toggleAnamorphicFlare: () => void;
  setCelestialGridMode: (mode: CelestialGridMode) => void;
  cycleCelestialGridMode: () => void;
  setSelectedGuideStar: (id: string | null) => void;
  lookAtGuideStar: (starId: string) => void;
  clearStarLookTarget: () => void;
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
  skyExposureMode: "AUTO",
  isPaused: false,
  isLiveRealTime: true,
  simRateSecPerSec: 1,
  timeWarpVersion: 0,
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
  showResonanceOverlay: true,
  showAuroras: true,
  showMethaneCirrus: true,
  showRings: true,
  showRingBoulders: true,
  layersPanelOpen: false,
  eventsPanelOpen: false,
  activeEphemerisId: null,
  lastFoundTritonEvent: null,
  cameraPresetRequest: null,
  selectedMoonId: null,
  outerMoonSpeedMultiplier: 1,
  diagnosticsOpen: false,
  photoMode: false,
  photoCaptureRequest: 0,
  showConstellations: false,
  showGuideStars: false,
  showZodiacalLight: true,
  showAnamorphicFlare: true,
  celestialGridMode: "OFF",
  selectedGuideStarId: null,
  starLookTargetDir: null,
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
    set((state) => {
      const leavingPilot =
        state.cameraMode === "PILOT_PROBE" &&
        cameraMode !== "PILOT_PROBE";
      const restoredTimeState = leavingPilot
        ? {
            simRateSecPerSec: pilotReturnRateSecPerSec,
            isLiveRealTime: pilotReturnIsLiveRealTime,
          }
        : {};
      if (cameraMode === "PILOT_PROBE") {
        if (state.cameraMode !== "PILOT_PROBE") {
          pilotReturnRateSecPerSec = state.simRateSecPerSec;
          pilotReturnIsLiveRealTime = state.isLiveRealTime;
        }
        return {
          cameraMode,
          selectedMoonId: null,
          voyagerOpticalView: false,
          cameraPresetRequest: null,
          simRateSecPerSec: PROBE_TIME_SCALE,
          isLiveRealTime: false,
          isPaused: false,
          ...(state.cameraMode === "VOYAGER_1989"
            ? { activeEphemerisId: null }
            : {}),
        };
      }
      if (
        cameraMode === "VOYAGER_1989" &&
        state.cameraMode !== "VOYAGER_1989"
      ) {
        voyagerRuntime.progress = 0.08;
        return {
          ...restoredTimeState,
          cameraMode,
          voyagerProgress: 0.08,
          voyagerPlaying: true,
          voyagerOpticalView: false,
          activeMilestoneId: "approach",
          selectedMoonId: null,
          cameraPresetRequest: null,
          isPaused: false,
          eventsPanelOpen: false,
          activeEphemerisId: null,
        };
      }
      if (cameraMode === "TRITON") {
        return {
          ...restoredTimeState,
          cameraMode,
          selectedMoonId: "triton",
          voyagerOpticalView: false,
          cameraPresetRequest: null,
          ...(state.cameraMode === "VOYAGER_1989"
            ? { activeEphemerisId: null }
            : {}),
        };
      }
      return {
        ...restoredTimeState,
        cameraMode,
        selectedMoonId: null,
        cameraPresetRequest: null,
        ...(cameraMode === "ORBIT"
          ? { voyagerOpticalView: false }
          : {}),
        ...(state.cameraMode === "VOYAGER_1989"
          ? { activeEphemerisId: null }
          : {}),
      };
    }),
  setColorPalette: (colorPalette) => set({ colorPalette }),
  setSkyExposureMode: (skyExposureMode) => set({ skyExposureMode }),
  setPaused: (isPaused) => set({ isPaused }),
  togglePaused: () => set((state) => ({ isPaused: !state.isPaused })),
  setSimRate: (simRateSecPerSec) => {
    if (useSimStore.getState().cameraMode === "PILOT_PROBE") {
      return;
    }
    set({
      simRateSecPerSec,
      isLiveRealTime: false,
      isPaused: false,
      activeEphemerisId: null,
    });
  },
  stepSimRate: (direction) => {
    if (useSimStore.getState().cameraMode === "PILOT_PROBE") {
      return;
    }
    set((state) => {
      const rates = SIM_RATE_PRESETS.map((preset) => preset.value);
      const currentIndex = rates.reduce(
        (bestIndex, value, index) =>
          Math.abs(value - state.simRateSecPerSec) <
          Math.abs(rates[bestIndex] - state.simRateSecPerSec)
            ? index
            : bestIndex,
        0,
      );
      const nextIndex = Math.min(
        rates.length - 1,
        Math.max(0, currentIndex + direction),
      );
      return {
        simRateSecPerSec: rates[nextIndex],
        isLiveRealTime: false,
        isPaused: false,
        activeEphemerisId: null,
      };
    });
  },
  syncToLiveRealTime: () => {
    if (useSimStore.getState().cameraMode === "PILOT_PROBE") {
      return;
    }
    set((state) => {
      const now = Date.now();
      setSimClockEpoch(now);
      return {
        simRateSecPerSec: 1,
        isLiveRealTime: true,
        isPaused: false,
        timeWarpVersion: state.timeWarpVersion + 1,
        activeEphemerisId: null,
      };
    });
  },
  jumpToEpochMs: (epochMs) =>
    set((state) => {
      setSimClockEpoch(epochMs);
      return {
        ...(state.cameraMode === "VOYAGER_1989"
          ? {
              cameraMode: "ORBIT" as const,
              selectedMoonId: null,
              voyagerOpticalView: false,
            }
          : {}),
        isLiveRealTime: false,
        timeWarpVersion: state.timeWarpVersion + 1,
        activeEphemerisId: null,
        lastFoundTritonEvent: null,
        cameraPresetRequest: null,
        starLookTargetDir: null,
      };
    }),
  setOuterMoonSpeedMultiplier: (outerMoonSpeedMultiplier) =>
    set({
      outerMoonSpeedMultiplier: Math.max(
        1,
        Math.min(120, outerMoonSpeedMultiplier),
      ),
    }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
  setMasterVolume: (masterVolume) =>
    set({ masterVolume: Math.min(1, Math.max(0, masterVolume)) }),
  updateProbeTelemetry: (telemetry) =>
    set((state) => ({
      probeTelemetry: { ...state.probeTelemetry, ...telemetry },
    })),
  setVoyagerProgress: (voyagerProgress) => {
    const clamped = Math.max(0, Math.min(1, voyagerProgress));
    voyagerRuntime.progress = clamped;
    set({ voyagerProgress: clamped });
  },
  setVoyagerPlaying: (voyagerPlaying) =>
    set((state) => {
      if (voyagerPlaying && state.voyagerProgress >= 1) {
        voyagerRuntime.progress = 0;
        return {
          voyagerPlaying,
          voyagerProgress: 0,
          activeMilestoneId: VOYAGER_MILESTONES[0].id,
        };
      }
      return { voyagerPlaying };
    }),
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
    voyagerRuntime.progress = milestone.t;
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
  toggleResonanceOverlay: () =>
    set((state) => ({
      showResonanceOverlay: !state.showResonanceOverlay,
    })),
  toggleAuroras: () =>
    set((state) => ({
      showAuroras: !state.showAuroras,
    })),
  toggleMethaneCirrus: () =>
    set((state) => ({
      showMethaneCirrus: !state.showMethaneCirrus,
    })),
  toggleRings: () =>
    set((state) => ({
      showRings: !state.showRings,
    })),
  toggleRingBoulders: () =>
    set((state) => ({
      showRingBoulders: !state.showRingBoulders,
    })),
  toggleLayersPanel: () =>
    set((state) => ({
      layersPanelOpen: !state.layersPanelOpen,
    })),
  toggleEventsPanel: () =>
    set((state) => ({
      eventsPanelOpen: !state.eventsPanelOpen,
    })),
  jumpToEphemerisEvent: (eventId) => {
    const event = getNeptuneEphemerisEventById(eventId);
    if (!event) {
      return;
    }
    const preset = buildEphemerisCameraPreset(
      event,
      nextCameraPresetVersion(),
    );
    setSimClockEpoch(event.epochMs);
    set((state) => ({
      cameraMode: "ORBIT",
      selectedMoonId: null,
      voyagerOpticalView: false,
      isLiveRealTime: false,
      isPaused: false,
      simRateSecPerSec: event.recommendedRate,
      timeWarpVersion: state.timeWarpVersion + 1,
      activeEphemerisId: event.id,
      lastFoundTritonEvent: null,
      cameraPresetRequest: preset,
      colorPalette: event.paletteHint ?? state.colorPalette,
      starLookTargetDir: null,
      showRings: event.showRings ?? state.showRings,
      showMethaneCirrus:
        event.showMethaneCirrus ?? state.showMethaneCirrus,
      showInnerMoons:
        event.showInnerMoons ?? state.showInnerMoons,
    }));
    neptuneAudio.playEphemerisCue("epoch");
  },
  searchAndJumpTritonEvent: (kind, direction) => {
    let searchDays = simClock.daysSinceJ2000;
    const previousEvent = useSimStore.getState().lastFoundTritonEvent;
    if (previousEvent && previousEvent.kind === kind) {
      const previousTargetMs =
        getTritonEventTargetEpoch(previousEvent);
      if (
        simClock.epochMs >= previousTargetMs &&
        simClock.epochMs <= previousEvent.endEpochMs
      ) {
        const boundaryMs =
          direction === 1
            ? previousEvent.endEpochMs
            : previousEvent.startEpochMs;
        searchDays += (boundaryMs - simClock.epochMs) / MS_PER_DAY;
      }
    }
    const event = findTritonEvent(
      searchDays,
      kind,
      direction,
    );
    if (!event) {
      return;
    }
    const isTransit = kind === "TRANSIT_SHADOW";
    const targetEpochMs = getTritonEventTargetEpoch(event);
    const preset = isTransit
      ? buildTritonShadowCameraPreset(
          event,
          nextCameraPresetVersion(),
        )
      : null;
    setSimClockEpoch(targetEpochMs);
    set((state) => ({
      cameraMode: "ORBIT",
      selectedMoonId: isTransit ? null : "triton",
      voyagerOpticalView: false,
      isLiveRealTime: false,
      isPaused: false,
      simRateSecPerSec: isTransit ? 300 : 180,
      timeWarpVersion: state.timeWarpVersion + 1,
      activeEphemerisId: null,
      lastFoundTritonEvent: event,
      cameraPresetRequest: preset,
      eventsPanelOpen: false,
      starLookTargetDir: null,
      showOuterMoons: true,
      showMethaneCirrus: true,
    }));
    neptuneAudio.playEphemerisCue("eclipse");
  },
  reframeLastTritonEvent: () => {
    set((state) => {
      const event = state.lastFoundTritonEvent;
      if (!event) {
        return {};
      }
      if (event.kind === "TRANSIT_SHADOW") {
        return {
          cameraMode: "ORBIT" as const,
          selectedMoonId: null,
          voyagerOpticalView: false,
          cameraPresetRequest: buildTritonShadowCameraPreset(
            event,
            nextCameraPresetVersion(),
          ),
          eventsPanelOpen: false,
        };
      }
      return {
        cameraMode: "ORBIT" as const,
        selectedMoonId: "triton",
        voyagerOpticalView: false,
        cameraPresetRequest: null,
        eventsPanelOpen: false,
      };
    });
  },
  clearCameraPresetRequest: () =>
    set({ cameraPresetRequest: null }),
  applyLayerPreset: (preset) =>
    set(() => {
      if (preset === "SCIENTIFIC") {
        return {
          showAuroras: true,
          showMethaneCirrus: true,
          showRings: true,
          showRingBoulders: true,
          showInnerMoons: true,
          showOuterMoons: true,
          showMoonOrbits: true,
          showMoonLabels: true,
          showResonanceOverlay: true,
          showZodiacalLight: true,
          showAnamorphicFlare: true,
          showConstellations: true,
          showGuideStars: true,
          celestialGridMode: "ECLIPTIC" as const,
        };
      }
      if (preset === "MINIMAL") {
        return {
          showAuroras: false,
          showMethaneCirrus: false,
          showRings: false,
          showRingBoulders: false,
          showInnerMoons: false,
          showOuterMoons: false,
          showMoonOrbits: false,
          showMoonLabels: false,
          showResonanceOverlay: false,
          showZodiacalLight: false,
          showAnamorphicFlare: false,
          showConstellations: false,
          showGuideStars: false,
          celestialGridMode: "OFF" as const,
        };
      }
      return {
        showAuroras: true,
        showMethaneCirrus: true,
        showRings: true,
        showRingBoulders: true,
        showInnerMoons: true,
        showOuterMoons: true,
        showMoonOrbits: false,
        showMoonLabels: false,
        showResonanceOverlay: false,
        showZodiacalLight: true,
        showAnamorphicFlare: true,
        showConstellations: false,
        showGuideStars: false,
        celestialGridMode: "OFF" as const,
      };
    }),
  selectMoon: (id) =>
    set(
      id
        ? {
            selectedMoonId: id,
            cameraMode: "ORBIT",
            voyagerOpticalView: false,
            cameraPresetRequest: null,
          }
        : {
            selectedMoonId: null,
            cameraMode: "ORBIT",
            cameraPresetRequest: null,
          },
    ),
  clearMoonFocus: () =>
    set({
      selectedMoonId: null,
      cameraMode: "ORBIT",
      voyagerOpticalView: false,
      cameraPresetRequest: null,
    }),
  toggleDiagnostics: () =>
    set((state) => ({
      diagnosticsOpen: !state.diagnosticsOpen,
    })),
  togglePhotoMode: () =>
    set((state) => ({
      photoMode: !state.photoMode,
    })),
  requestPhotoCapture: () =>
    set((state) => ({
      photoCaptureRequest: state.photoCaptureRequest + 1,
    })),
  toggleConstellations: () =>
    set((state) => ({
      showConstellations: !state.showConstellations,
    })),
  toggleGuideStars: () =>
    set((state) => ({
      showGuideStars: !state.showGuideStars,
    })),
  toggleZodiacalLight: () =>
    set((state) => ({
      showZodiacalLight: !state.showZodiacalLight,
    })),
  toggleAnamorphicFlare: () =>
    set((state) => ({
      showAnamorphicFlare: !state.showAnamorphicFlare,
    })),
  setCelestialGridMode: (celestialGridMode) =>
    set({ celestialGridMode }),
  cycleCelestialGridMode: () =>
    set((state) => ({
      celestialGridMode:
        GRID_MODE_CYCLE[state.celestialGridMode],
    })),
  setSelectedGuideStar: (selectedGuideStarId) =>
    set({ selectedGuideStarId }),
  lookAtGuideStar: (starId) => {
    const star = BRIGHT_STARS_BY_ID.get(starId);
    if (!star) {
      return;
    }
    const state = useSimStore.getState();
    if (state.cameraMode !== "ORBIT" && state.cameraMode !== "TRITON") {
      return;
    }
    equatorialToEclipticDir(
      star.raHours,
      star.decDeg,
      lookAtScratch,
    );
    set({
      cameraMode: "ORBIT",
      selectedMoonId: null,
      voyagerOpticalView: false,
      cameraPresetRequest: null,
      selectedGuideStarId: starId,
      starLookTargetDir: [
        lookAtScratch.x,
        lookAtScratch.y,
        lookAtScratch.z,
      ],
    });
  },
  clearStarLookTarget: () => set({ starLookTargetDir: null }),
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
