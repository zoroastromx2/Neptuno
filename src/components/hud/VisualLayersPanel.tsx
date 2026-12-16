"use client";

import { memo, useEffect, useRef } from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  ALL_NEPTUNE_MOONS,
  IRREGULAR_OUTER_MOONS,
  REGULAR_INNER_MOONS,
} from "@/data/neptuneMoonsCatalog";
import { ADAMS_BOULDER_COUNT } from "@/math/neptuneConstants";
import {
  useSimStore,
  type CelestialGridMode,
  type LayerPreset,
} from "@/store/useSimStore";

const GRID_LABELS: Record<CelestialGridMode, string> = {
  OFF: "Off",
  ECLIPTIC: "Eclíptica",
  GALACTIC: "Galáctica",
  BOTH: "Ambas",
};

const PRESETS: Array<{
  id: LayerPreset;
  label: string;
  detail: string;
}> = [
  { id: "CINEMATIC", label: "Cine", detail: "Foto limpia" },
  {
    id: "SCIENTIFIC",
    label: "Científico",
    detail: "Telemetría completa",
  },
  {
    id: "MINIMAL",
    label: "Mínimo",
    detail: "Superficie pura",
  },
];

function playToggle(): void {
  neptuneAudio.playUiClick("toggle");
}

export const VisualLayersPanel = memo(
  function VisualLayersPanel() {
    const panelRef = useRef<HTMLDivElement | null>(null);
    const layersPanelOpen = useSimStore(
      (state) => state.layersPanelOpen,
    );
    const toggleLayersPanel = useSimStore(
      (state) => state.toggleLayersPanel,
    );
    const applyLayerPreset = useSimStore(
      (state) => state.applyLayerPreset,
    );

    const showAuroras = useSimStore(
      (state) => state.showAuroras,
    );
    const showMethaneCirrus = useSimStore(
      (state) => state.showMethaneCirrus,
    );
    const showRings = useSimStore((state) => state.showRings);
    const showRingBoulders = useSimStore(
      (state) => state.showRingBoulders,
    );
    const showResonanceOverlay = useSimStore(
      (state) => state.showResonanceOverlay,
    );
    const showInnerMoons = useSimStore(
      (state) => state.showInnerMoons,
    );
    const showOuterMoons = useSimStore(
      (state) => state.showOuterMoons,
    );
    const showMoonOrbits = useSimStore(
      (state) => state.showMoonOrbits,
    );
    const showMoonLabels = useSimStore(
      (state) => state.showMoonLabels,
    );
    const showZodiacalLight = useSimStore(
      (state) => state.showZodiacalLight,
    );
    const showAnamorphicFlare = useSimStore(
      (state) => state.showAnamorphicFlare,
    );
    const showConstellations = useSimStore(
      (state) => state.showConstellations,
    );
    const showGuideStars = useSimStore(
      (state) => state.showGuideStars,
    );
    const celestialGridMode = useSimStore(
      (state) => state.celestialGridMode,
    );

    const toggleAuroras = useSimStore(
      (state) => state.toggleAuroras,
    );
    const toggleMethaneCirrus = useSimStore(
      (state) => state.toggleMethaneCirrus,
    );
    const toggleRings = useSimStore(
      (state) => state.toggleRings,
    );
    const toggleRingBoulders = useSimStore(
      (state) => state.toggleRingBoulders,
    );
    const toggleResonanceOverlay = useSimStore(
      (state) => state.toggleResonanceOverlay,
    );
    const toggleInnerMoons = useSimStore(
      (state) => state.toggleInnerMoons,
    );
    const toggleOuterMoons = useSimStore(
      (state) => state.toggleOuterMoons,
    );
    const toggleMoonOrbits = useSimStore(
      (state) => state.toggleMoonOrbits,
    );
    const toggleMoonLabels = useSimStore(
      (state) => state.toggleMoonLabels,
    );
    const toggleZodiacalLight = useSimStore(
      (state) => state.toggleZodiacalLight,
    );
    const toggleAnamorphicFlare = useSimStore(
      (state) => state.toggleAnamorphicFlare,
    );
    const toggleConstellations = useSimStore(
      (state) => state.toggleConstellations,
    );
    const toggleGuideStars = useSimStore(
      (state) => state.toggleGuideStars,
    );
    const cycleCelestialGridMode = useSimStore(
      (state) => state.cycleCelestialGridMode,
    );

    const activeCount =
      Number(showAuroras) +
      Number(showMethaneCirrus) +
      Number(showRings) +
      Number(showRingBoulders) +
      Number(showResonanceOverlay) +
      Number(showInnerMoons) +
      Number(showOuterMoons) +
      Number(showMoonOrbits) +
      Number(showMoonLabels) +
      Number(showZodiacalLight) +
      Number(showAnamorphicFlare) +
      Number(showConstellations) +
      Number(showGuideStars) +
      Number(celestialGridMode !== "OFF");

    const handlePreset = (preset: LayerPreset) => {
      neptuneAudio.playUiClick("select");
      applyLayerPreset(preset);
    };

    const handleHeader = () => {
      playToggle();
      toggleLayersPanel();
    };

    useEffect(() => {
      if (layersPanelOpen) {
        panelRef.current?.scrollIntoView({ block: "nearest" });
      }
    }, [layersPanelOpen]);

    return (
      <div ref={panelRef} className="visual-layers-panel">
        <button
          type="button"
          className="visual-layers-head"
          aria-expanded={layersPanelOpen}
          aria-controls="visual-layers-body"
          onClick={handleHeader}
        >
          <span>CAPAS VISUALES</span>
          <span className="visual-layers-meta">
            <span className="visual-layers-count">
              {activeCount}/14
            </span>
            <span className="visual-layers-hotkey">[L]</span>
            <span className="visual-layers-chevron">
              {layersPanelOpen ? "−" : "+"}
            </span>
          </span>
        </button>

        {layersPanelOpen ? (
          <div
            id="visual-layers-body"
            className="visual-layers-body"
          >
            <div
              className="visual-preset-row"
              role="group"
              aria-label="Presets de capas visuales"
            >
              {PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.id}
                  className="visual-preset"
                  title={preset.detail}
                  onClick={() => handlePreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="visual-layers-group">
              <div className="visual-layers-group-label">
                SISTEMA PLANETARIO
              </div>
              <div className="visual-layers-chip-grid">
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showAuroras ? "is-active" : ""
                  }`}
                  aria-pressed={showAuroras}
                  onClick={() => {
                    playToggle();
                    toggleAuroras();
                  }}
                >
                  Auroras 47°
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showMethaneCirrus ? "is-active" : ""
                  }`}
                  aria-pressed={showMethaneCirrus}
                  onClick={() => {
                    playToggle();
                    toggleMethaneCirrus();
                  }}
                >
                  Cirros Metano
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showRings ? "is-active" : ""
                  }`}
                  aria-pressed={showRings}
                  onClick={() => {
                    playToggle();
                    toggleRings();
                  }}
                >
                  Anillos / Adams
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showRingBoulders ? "is-active" : ""
                  }`}
                  aria-pressed={showRingBoulders}
                  onClick={() => {
                    playToggle();
                    toggleRingBoulders();
                  }}
                >
                  Bloques Hielo ({ADAMS_BOULDER_COUNT})
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showResonanceOverlay ? "is-active" : ""
                  }`}
                  aria-pressed={showResonanceOverlay}
                  onClick={() => {
                    playToggle();
                    toggleResonanceOverlay();
                  }}
                >
                  Resonancia 42:43
                </button>
              </div>
            </div>

            <div className="visual-layers-group">
              <div className="visual-layers-group-label">
                SISTEMA LUNAR ({ALL_NEPTUNE_MOONS.length})
              </div>
              <div className="visual-layers-chip-grid">
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showInnerMoons ? "is-active" : ""
                  }`}
                  aria-pressed={showInnerMoons}
                  onClick={() => {
                    playToggle();
                    toggleInnerMoons();
                  }}
                >
                  Regulares ({REGULAR_INNER_MOONS.length})
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showOuterMoons ? "is-active" : ""
                  }`}
                  aria-pressed={showOuterMoons}
                  onClick={() => {
                    playToggle();
                    toggleOuterMoons();
                  }}
                >
                  Irregulares ({IRREGULAR_OUTER_MOONS.length})
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showMoonOrbits ? "is-active" : ""
                  }`}
                  aria-pressed={showMoonOrbits}
                  onClick={() => {
                    playToggle();
                    toggleMoonOrbits();
                  }}
                >
                  Órbitas
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showMoonLabels ? "is-active" : ""
                  }`}
                  aria-pressed={showMoonLabels}
                  onClick={() => {
                    playToggle();
                    toggleMoonLabels();
                  }}
                >
                  Etiquetas
                </button>
              </div>
            </div>

            <div className="visual-layers-group">
              <div className="visual-layers-group-label">
                CIELO Y NAVEGACIÓN
              </div>
              <div className="visual-layers-chip-grid">
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showZodiacalLight ? "is-active" : ""
                  }`}
                  aria-pressed={showZodiacalLight}
                  onClick={() => {
                    playToggle();
                    toggleZodiacalLight();
                  }}
                >
                  Luz Zodiacal
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showAnamorphicFlare ? "is-active" : ""
                  }`}
                  aria-pressed={showAnamorphicFlare}
                  onClick={() => {
                    playToggle();
                    toggleAnamorphicFlare();
                  }}
                >
                  Flare Anamórfico
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showConstellations ? "is-active" : ""
                  }`}
                  aria-pressed={showConstellations}
                  onClick={() => {
                    playToggle();
                    toggleConstellations();
                  }}
                >
                  Constelaciones
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip ${
                    showGuideStars ? "is-active" : ""
                  }`}
                  aria-pressed={showGuideStars}
                  onClick={() => {
                    playToggle();
                    toggleGuideStars();
                  }}
                >
                  Star Tracker
                </button>
                <button
                  type="button"
                  className={`visual-layer-chip visual-layer-grid-chip ${
                    celestialGridMode !== "OFF"
                      ? "is-active"
                      : ""
                  }`}
                  aria-pressed={celestialGridMode !== "OFF"}
                  onClick={() => {
                    playToggle();
                    cycleCelestialGridMode();
                  }}
                >
                  <span>Cuadrícula</span>
                  <strong>
                    {GRID_LABELS[celestialGridMode]}
                  </strong>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  },
);
