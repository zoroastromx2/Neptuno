"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  neptuneAudio,
  type UiClickType,
} from "@/audio/NeptuneAudioEngine";
import {
  ADAMS_ARCS,
  ADAMS_RING_RADIUS_WORLD,
  NEPTUNE_AXIAL_TILT_DEG,
  NEPTUNE_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import {
  formatDecimal,
  formatInteger,
  isTextInput,
} from "@/lib/format";
import {
  useSimStore,
  type CameraMode,
  type ColorPalette,
  type SkyExposureMode,
} from "@/store/useSimStore";
import { DiagnosticsPanel } from "./DiagnosticsPanel";
import { CelestialNavPanel } from "./CelestialNavPanel";
import { EventsEphemerisPanel } from "./EventsEphemerisPanel";
import { MoonCatalogPanel } from "./MoonCatalogPanel";
import { ProbeNavOverlay } from "./ProbeNavOverlay";
import { TimeControlBar } from "./TimeControlBar";
import { VisualLayersPanel } from "./VisualLayersPanel";

const CAMERA_OPTIONS: Array<{
  id: CameraMode;
  index: string;
  label: string;
  detail: string;
}> = [
  {
    id: "ORBIT",
    index: "01",
    label: "Órbita Libre",
    detail: "Arrastrar · Rueda",
  },
  {
    id: "TRITON",
    index: "02",
    label: "Tritón (Retrógrada)",
    detail: "Arrastrar · Rueda · 156,885°",
  },
  {
    id: "PILOT_PROBE",
    index: "03",
    label: "Pilotar Sonda 6-DOF",
    detail: "Cámara inercial · SAS X",
  },
  {
    id: "VOYAGER_1989",
    index: "04",
    label: "Sobrevuelo Voyager 2 1989",
    detail: "Retrodispersión Mie",
  },
];

const PALETTE_OPTIONS: Array<{
  id: ColorPalette;
  label: string;
  detail: string;
}> = [
  {
    id: "TRUE_COLOR",
    label: "Color Real 2024",
    detail: "Aguamarina calibrada",
  },
  {
    id: "VOYAGER_ENHANCED",
    label: "Voyager 2 Contraste",
    detail: "Cobalto aumentado",
  },
];

const SKY_EXPOSURE_OPTIONS: Array<{
  id: SkyExposureMode;
  label: string;
}> = [
  { id: "AUTO", label: "Auto" },
  { id: "REALISTIC_DARK", label: "Realista" },
  { id: "DEEP_FIELD", label: "Cielo profundo" },
];

const CONTROL_LEGEND = [
  ["W / S", "Empuje principal · retro"],
  ["A / D", "Translación lateral · guiñada"],
  ["Q / E", "Rolido RCS"],
  ["↑ / ↓", "Cabeceo RCS"],
  ["ESPACIO / MAYÚS", "Traslación vertical ±Y"],
  ["X", "SAS orbital · circularizar"],
];

const SUN_DISTANCE = "30,07 UA";

function AudioSpectrum({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context2d = canvas.getContext("2d");
    if (!context2d) {
      return;
    }

    let animationFrame = 0;
    let spectrumBuffer = new Uint8Array(0);
    const barCount = 30;
    const smoothed = new Float32Array(barCount);
    let phase = 0;
    let gradient: CanvasGradient | null = null;
    let gradientWidth = 0;
    let gradientHeight = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const pixelWidth = Math.floor(width * dpr);
      const pixelHeight = Math.floor(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        gradient = null;
      }
      context2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      context2d.clearRect(0, 0, width, height);

      if (
        !gradient ||
        gradientWidth !== width ||
        gradientHeight !== height
      ) {
        gradient = context2d.createLinearGradient(0, height, width, 0);
        gradient.addColorStop(0, "rgba(68, 206, 255, 0.78)");
        gradient.addColorStop(0.62, "rgba(95, 167, 255, 0.72)");
        gradient.addColorStop(1, "rgba(166, 118, 255, 0.82)");
        gradientWidth = width;
        gradientHeight = height;
      }

      const binCount = active ? neptuneAudio.getFrequencyBinCount() : 0;
      if (spectrumBuffer.length !== binCount) {
        spectrumBuffer = new Uint8Array(binCount);
      }
      const hasSignal =
        active &&
        binCount > 0 &&
        neptuneAudio.getFrequencyData(spectrumBuffer);

      if (active) {
        phase += 0.035;
      }
      const barWidth = width / barCount;
      for (let index = 0; index < barCount; index += 1) {
        let target = 0;
        if (hasSignal) {
          const normalized = index / barCount;
          const bin = Math.min(
            binCount - 1,
            Math.floor(Math.pow(normalized, 1.65) * binCount * 0.72),
          );
          target = spectrumBuffer[bin] / 255;
        } else {
          target =
            0.035 +
            Math.max(0, Math.sin(phase + index * 0.52)) * 0.026;
        }
        smoothed[index] +=
          (target - smoothed[index]) *
          (active ? (hasSignal ? 0.32 : 0.08) : 1);
        const barHeight = Math.max(1.5, smoothed[index] * height * 0.94);
        const x = index * barWidth + barWidth * 0.24;
        const y = height - barHeight;
        context2d.fillStyle = gradient;
        context2d.globalAlpha = active ? 0.92 : 0.28;
        context2d.fillRect(x, y, Math.max(1, barWidth * 0.5), barHeight);
      }
      context2d.globalAlpha = 1;

      if (active && width > 0 && height > 0) {
        animationFrame = requestAnimationFrame(draw);
      } else {
        animationFrame = 0;
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!active || animationFrame === 0) {
        draw();
      }
    });
    resizeObserver.observe(canvas);

    draw();
    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animationFrame);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      className="audio-spectrum"
      aria-hidden="true"
    />
  );
}

function ProbeTelemetryPanel() {
  const telemetry = useSimStore((state) => state.probeTelemetry);
  return (
    <section className="telemetry glass-panel" aria-live="polite">
      <div className="telemetry-head">
        <span>SONDA RECONOCIMIENTO</span>
        <span
          className={`thrust-led ${telemetry.thrusting ? "is-firing" : ""}`}
        >
          RCS {telemetry.thrusting ? "ON" : "STBY"}
        </span>
      </div>
      <div className="telemetry-grid">
        <div className="metric">
          <span className="metric-label">ALTITUD</span>
          <span className="metric-value">
            {formatInteger(telemetry.altitudeKm)}
          </span>
          <span className="metric-unit">km</span>
        </div>
        <div className="metric">
          <span className="metric-label">VELOCIDAD</span>
          <span className="metric-value">
            {formatDecimal(telemetry.speedKms)}
          </span>
          <span className="metric-unit">km/s</span>
        </div>
        <div className="metric">
          <span className="metric-label">FLUJO MAGNÉTICO</span>
          <span className="metric-value">
            {formatInteger(telemetry.magneticFlux)}
          </span>
          <span className="metric-unit">nT</span>
        </div>
      </div>
      <div className="telemetry-foot">
        <span>NEWTON CENTRAL · n-cuerpos</span>
        <span>Δ RAPIDEZ · RAPIER 3D</span>
      </div>
    </section>
  );
}

export function NeptuneHUD() {
  const cameraMode = useSimStore((state) => state.cameraMode);
  const colorPalette = useSimStore((state) => state.colorPalette);
  const skyExposureMode = useSimStore(
    (state) => state.skyExposureMode,
  );
  const audioEnabled = useSimStore((state) => state.audioEnabled);
  const masterVolume = useSimStore((state) => state.masterVolume);
  const showGuideStars = useSimStore(
    (state) => state.showGuideStars,
  );
  const setCameraMode = useSimStore((state) => state.setCameraMode);
  const setColorPalette = useSimStore((state) => state.setColorPalette);
  const setSkyExposureMode = useSimStore(
    (state) => state.setSkyExposureMode,
  );
  const setAudioEnabled = useSimStore((state) => state.setAudioEnabled);
  const setMasterVolume = useSimStore((state) => state.setMasterVolume);
  const [consoleOpen, setConsoleOpen] = useState(true);

  useEffect(() => {
    if (
      window.matchMedia("(max-width: 820px), (max-height: 500px)").matches
    ) {
      setConsoleOpen(false);
    }
  }, []);

  useEffect(() => {
    neptuneAudio.setMasterVolume(masterVolume);
  }, [masterVolume]);

  useEffect(() => {
    return () => {
      neptuneAudio.dispose();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        useSimStore.getState().photoMode ||
        event.code !== "KeyC" ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }
      event.preventDefault();
      const state = useSimStore.getState();
      const turningOn =
        !state.showConstellations && !state.showGuideStars;
      if (state.showConstellations) {
        state.toggleConstellations();
      }
      if (state.showGuideStars) {
        state.toggleGuideStars();
      }
      if (turningOn) {
        state.toggleConstellations();
        state.toggleGuideStars();
        neptuneAudio.playStarLockCue(true);
      } else {
        neptuneAudio.playUiClick("toggle");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () =>
      window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        useSimStore.getState().photoMode ||
        event.code !== "KeyG" ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }
      event.preventDefault();
      useSimStore.getState().cycleCelestialGridMode();
      neptuneAudio.playUiClick("toggle");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () =>
      window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        useSimStore.getState().photoMode ||
        event.code !== "KeyL" ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }
      event.preventDefault();
      useSimStore.getState().toggleLayersPanel();
      neptuneAudio.playUiClick("toggle");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () =>
      window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const playClick = (type: UiClickType) => {
    neptuneAudio.playUiClick(type);
  };

  const handleCameraMode = (
    mode: CameraMode,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    playClick("select");
    setCameraMode(mode);
    event.currentTarget.blur();
  };

  const handlePalette = (
    palette: ColorPalette,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    playClick("toggle");
    setColorPalette(palette);
    event.currentTarget.blur();
  };

  const handleSkyExposure = (
    mode: SkyExposureMode,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    playClick("toggle");
    setSkyExposureMode(mode);
    event.currentTarget.blur();
  };

  const handleAudioToggle = (
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    const nextEnabled = !audioEnabled;
    setAudioEnabled(nextEnabled);
    void neptuneAudio
      .setEnabled(nextEnabled)
      .then(() => {
        if (nextEnabled) {
          neptuneAudio.playUiClick("alert");
        }
      })
      .catch(() => {
        if (nextEnabled) {
          setAudioEnabled(false);
          void neptuneAudio.setEnabled(false);
        }
      });
    event.currentTarget.blur();
  };

  const handleVolume = (event: ChangeEvent<HTMLInputElement>) => {
    const nextVolume = Number(event.currentTarget.value);
    setMasterVolume(nextVolume);
    neptuneAudio.setMasterVolume(nextVolume);
  };

  const handleConsoleToggle = () => {
    playClick("toggle");
    setConsoleOpen((current) => !current);
  };

  const isPiloting = cameraMode === "PILOT_PROBE";

  return (
    <div
      className={`hud ${
        cameraMode === "VOYAGER_1989" ? "hud--voyager" : ""
      }`}
    >
      <header className="hud-brand">
        <div className="brand-overline">
          <span className="signal-dot" />
          <span>SISTEMA NEPTUNIANO</span>
          <span className="brand-separator">/</span>
          <span>OPERACIÓN ADAMS</span>
        </div>
        <h1>
          NEPTUNO<span>VIII</span>
        </h1>
        <div className="brand-meta">
          <span>R<sub>EQ</sub> 24.764 km</span>
          <span>OBLATO 0,0171</span>
          <span>EJE {NEPTUNE_AXIAL_TILT_DEG.toFixed(2)}°</span>
          <span>TSL · WEBGPU</span>
        </div>
      </header>

      <section
        className={`control-panel glass-panel ${
          consoleOpen ? "is-open" : "is-collapsed"
        }`}
        aria-label="Controles de simulación"
      >
        <button
          type="button"
          className="panel-kicker panel-toggle"
          onClick={handleConsoleToggle}
          aria-expanded={consoleOpen}
          aria-controls="mission-console-body"
          aria-label={
            consoleOpen
              ? "Contraer consola de misión"
              : "Expandir consola de misión"
          }
        >
          <span>CONSOLA DE MISIÓN</span>
          <span className="panel-live">
            <span className="signal-dot" /> EN LÍNEA
          </span>
          <span className="panel-toggle-icon" aria-hidden="true">
            {consoleOpen ? "−" : "+"}
          </span>
        </button>

        {consoleOpen ? (
          <div id="mission-console-body" className="panel-body">
        <div className="panel-section">
          <div className="section-heading">
            <span>CÁMARA</span>
            <span className="section-index">01</span>
          </div>
          <div className="mode-list">
            {CAMERA_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.id}
                className={`mode-button ${
                  cameraMode === option.id ? "is-active" : ""
                }`}
                aria-pressed={cameraMode === option.id}
                onClick={(event) => handleCameraMode(option.id, event)}
              >
                <span className="mode-index">{option.index}</span>
                <span className="mode-copy">
                  <span className="mode-label">{option.label}</span>
                  <span className="mode-detail">{option.detail}</span>
                </span>
                <span className="mode-target" />
              </button>
            ))}
          </div>
        </div>

        <div className="panel-section">
          <div className="section-heading">
            <span>PALETA ESPECTRAL</span>
            <span className="section-index">02</span>
          </div>
          <div className="palette-grid">
            {PALETTE_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.id}
                className={`palette-button ${
                  colorPalette === option.id ? "is-active" : ""
                }`}
                aria-pressed={colorPalette === option.id}
                onClick={(event) => handlePalette(option.id, event)}
              >
                <span className={`swatch ${option.id.toLowerCase()}`} />
                <span className="palette-label">{option.label}</span>
                <span className="palette-detail">{option.detail}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="panel-section">
          <div className="section-heading">
            <span>FONDO ESTELAR</span>
            <span className="section-index">03</span>
          </div>
          <div
            className="sky-mode-pill"
            role="group"
            aria-label="Exposición del fondo estelar"
          >
            <span className="sky-mode-pill-label">FONDO</span>
            {SKY_EXPOSURE_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.id}
                className={`sky-mode-option ${
                  skyExposureMode === option.id ? "is-active" : ""
                }`}
                aria-pressed={skyExposureMode === option.id}
                onClick={(event) =>
                  handleSkyExposure(option.id, event)
                }
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <VisualLayersPanel />

        <div className="panel-section audio-section">
          <div className="section-heading">
            <span>AUDIO SINTETIZADO</span>
            <span className="section-index">04</span>
          </div>
          <div className="audio-head">
            <button
              type="button"
              className={`audio-toggle ${audioEnabled ? "is-active" : ""}`}
              aria-pressed={audioEnabled}
              onClick={handleAudioToggle}
            >
              <span className="audio-toggle-icon">
                {audioEnabled ? "◉" : "○"}
              </span>
              {audioEnabled ? "AUDIO ACTIVO" : "ACTIVAR AUDIO"}
            </button>
            <span className="audio-state">
              {audioEnabled ? "SINTETIZADO EN VIVO" : "EN ESPERA"}
            </span>
          </div>
          <AudioSpectrum active={audioEnabled} />
          <div className="volume-row">
            <label htmlFor="master-volume">VOLUMEN MAESTRO</label>
            <span>{Math.round(masterVolume * 100)}%</span>
            <input
              id="master-volume"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={masterVolume}
              onChange={handleVolume}
            />
          </div>
        </div>

        <div className="panel-footer">
          <span>
            ARCOS ADAMS ·{" "}
            {formatDecimal(
              ADAMS_RING_RADIUS_WORLD / NEPTUNE_RADIUS_WORLD,
            )}{" "}
            R<sub>N</sub>
          </span>
          <span>{ADAMS_ARCS.map((arc) => arc.name).join(" · ")}</span>
        </div>
          </div>
        ) : null}
      </section>

      <ProbeTelemetryPanel />

      {isPiloting ? (
        <section
          className="controls-legend glass-panel"
          aria-label="Controles de la sonda"
        >
          <div className="section-heading">
            <span>CONTROLES ACTIVOS</span>
            <span className="section-index">6-DOF</span>
          </div>
          <div className="legend-grid">
            {CONTROL_LEGEND.map(([keys, description]) => (
              <div className="legend-row" key={keys}>
                <kbd>{keys}</kbd>
                <span>{description}</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="scene-hint">
          {cameraMode === "ORBIT" &&
            "ARRASTRA PARA ORBITAR · RUEDA PARA ACERCAR"}
          {cameraMode === "TRITON" &&
            "TRITÓN · ARRASTRA PARA ORBITAR · RUEDA PARA ACERCAR"}
          {cameraMode === "VOYAGER_1989" &&
            "SOBREVUELO HISTÓRICO · LUZ FORWARD-SCATTERED"}
        </div>
      )}

      {isPiloting && (
        <div className="pilot-reticle" aria-hidden="true">
          <span className="reticle-corner top-left" />
          <span className="reticle-corner top-right" />
          <span className="reticle-corner bottom-left" />
          <span className="reticle-corner bottom-right" />
          <span className="reticle-cross horizontal" />
          <span className="reticle-cross vertical" />
          <span className="reticle-label">SONDA · 6-DOF · RCS</span>
        </div>
      )}

      <ProbeNavOverlay />

      <footer className="hud-footer">
        <span>MISIÓN ADAMS</span>
        <span>SOL · {SUN_DISTANCE}</span>
        <span>2024 RECALIBRACIÓN</span>
        <span>TRITÓN 156,885° RETRÓGRADO</span>
      </footer>

      <DiagnosticsPanel />
      <MoonCatalogPanel />
      <EventsEphemerisPanel />
      {showGuideStars ? <CelestialNavPanel /> : null}
      {cameraMode !== "VOYAGER_1989" ? <TimeControlBar /> : null}
    </div>
  );
}
