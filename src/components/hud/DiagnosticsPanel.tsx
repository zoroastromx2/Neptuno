"use client";

import { useEffect } from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  useSimStore,
  type AudioCtxStatus,
  type RenderBackendType,
} from "@/store/useSimStore";

function formatInteger(value: number): string {
  return Math.round(Number.isFinite(value) ? value : 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatDecimal(value: number): string {
  return (Number.isFinite(value) ? value : 0)
    .toFixed(1)
    .replace(".", ",");
}

function backendTone(backend: RenderBackendType): string {
  if (backend === "WebGPU") {
    return "is-good";
  }
  if (backend === "WebGL2 (Fallback)") {
    return "is-warn";
  }
  return "is-neutral";
}

function fpsTone(fps: number): string {
  if (fps >= 55) {
    return "is-good";
  }
  if (fps >= 30) {
    return "is-warn";
  }
  return "is-bad";
}

function audioTone(state: AudioCtxStatus): string {
  if (state === "running") {
    return "is-good";
  }
  if (state === "suspended") {
    return "is-warn";
  }
  return "is-neutral";
}

export function DiagnosticsPanel() {
  const diagnosticsOpen = useSimStore(
    (state) => state.diagnosticsOpen,
  );
  const diagnostics = useSimStore((state) => state.diagnostics);
  const toggleDiagnostics = useSimStore(
    (state) => state.toggleDiagnostics,
  );
  const updateAudioDiagnostics = useSimStore(
    (state) => state.updateAudioDiagnostics,
  );

  useEffect(() => {
    if (!diagnosticsOpen) {
      return;
    }
    const update = () => {
      updateAudioDiagnostics(neptuneAudio.getDiagnostics());
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [diagnosticsOpen, updateAudioDiagnostics]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Backquote" || event.repeat) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      toggleDiagnostics();
      neptuneAudio.playUiClick("toggle");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleDiagnostics]);

  const handleToggle = () => {
    toggleDiagnostics();
    neptuneAudio.playUiClick("toggle");
  };

  const backendClass = backendTone(diagnostics.backend);
  const sampleRate =
    diagnostics.audioSampleRate > 0
      ? `${formatDecimal(diagnostics.audioSampleRate / 1000)} kHz`
      : "—";

  return (
    <div
      className={`diagnostics-dock ${
        diagnosticsOpen ? "is-open" : ""
      }`}
    >
      <button
        type="button"
        className="diagnostics-pill glass-panel"
        onClick={handleToggle}
        aria-expanded={diagnosticsOpen}
        aria-controls="diagnostics-panel"
        aria-label="Abrir o cerrar diagnóstico técnico"
      >
        <span
          className={`diagnostics-dot ${backendClass}`}
          aria-hidden="true"
        />
        <span className="diagnostics-summary">
          [ {diagnostics.backend} · {diagnostics.fps} FPS ]
        </span>
        <span className="diagnostics-chevron" aria-hidden="true">
          {diagnosticsOpen ? "▾" : "▸"}
        </span>
      </button>

      {diagnosticsOpen ? (
        <section
          id="diagnostics-panel"
          className="diagnostics-panel glass-panel"
          aria-label="Diagnóstico técnico en tiempo real"
        >
          <div className="diagnostics-head">
            <span>DIAGNÓSTICO TÉCNICO</span>
            <span className="diagnostics-rate">
              {diagnosticsOpen ? "4 HZ" : "1 HZ"}
            </span>
          </div>

          <div className="diagnostics-row">
            <span className="diagnostics-label">BACKEND</span>
            <span className={`diagnostics-badge ${backendClass}`}>
              {diagnostics.backend}
            </span>
          </div>

          <div className="diagnostics-row diagnostics-row--metrics">
            <span className="diagnostics-label">RENDIMIENTO</span>
            <span
              className={`diagnostics-value ${fpsTone(
                diagnostics.fps,
              )}`}
            >
              {diagnostics.fps} FPS
            </span>
            <span className="diagnostics-metric">
              {formatDecimal(diagnostics.frameTimeMs)} ms
            </span>
            <span className="diagnostics-metric">
              {formatInteger(diagnostics.drawCalls)} calls
            </span>
            <span className="diagnostics-metric">
              {formatInteger(diagnostics.triangles)} tris
            </span>
          </div>

          <div className="diagnostics-row diagnostics-row--metrics">
            <span className="diagnostics-label">FÍSICA RAPIER</span>
            <span className="diagnostics-value">
              {formatInteger(diagnostics.rapierActiveBodies)} /{" "}
              {formatInteger(diagnostics.rapierTotalBodies)}
            </span>
            <span className="diagnostics-metric">dinámicos</span>
            <span className="diagnostics-metric">
              {formatInteger(diagnostics.rapierColliders)} colliders
            </span>
          </div>

          <div className="diagnostics-row diagnostics-row--metrics">
            <span className="diagnostics-label">WEB AUDIO API</span>
            <span
              className={`diagnostics-badge ${audioTone(
                diagnostics.audioState,
              )}`}
            >
              {diagnostics.audioState}
            </span>
            <span className="diagnostics-metric">{sampleRate}</span>
            <span className="diagnostics-metric">
              {diagnostics.audioActiveVoices}/6 impactos
            </span>
          </div>
        </section>
      ) : null}
    </div>
  );
}
