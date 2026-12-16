"use client";

import { useMemo } from "react";
import { Vector3 } from "three";
import {
  KM_PER_UNIT,
  computeTritonPosition3D,
} from "@/math/neptuneConstants";
import { J2000_EPOCH_MS, MS_PER_DAY } from "@/math/simClock";
import {
  VOYAGER_BASE_SPEED,
  VOYAGER_MISSION_END_LABEL,
  VOYAGER_MILESTONES,
  formatVoyagerMilestoneTime,
  formatVoyagerScet,
  getVoyagerEpochMs,
  getVoyagerMilestoneAtProgress,
  getVoyagerMilestoneById,
  getVoyagerPosition,
} from "@/data/voyager1989Mission";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { useSimStore } from "@/store/useSimStore";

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

export function VoyagerMissionHUD() {
  const cameraMode = useSimStore((state) => state.cameraMode);
  const voyagerProgress = useSimStore(
    (state) => state.voyagerProgress,
  );
  const voyagerPlaying = useSimStore((state) => state.voyagerPlaying);
  const voyagerSpeed = useSimStore((state) => state.voyagerSpeed);
  const voyagerOpticalView = useSimStore(
    (state) => state.voyagerOpticalView,
  );
  const voyagerLensMode = useSimStore(
    (state) => state.voyagerLensMode,
  );
  const voyagerVidiconFilter = useSimStore(
    (state) => state.voyagerVidiconFilter,
  );
  const activeMilestoneId = useSimStore(
    (state) => state.activeMilestoneId,
  );
  const setVoyagerProgress = useSimStore(
    (state) => state.setVoyagerProgress,
  );
  const setVoyagerPlaying = useSimStore(
    (state) => state.setVoyagerPlaying,
  );
  const setVoyagerSpeed = useSimStore(
    (state) => state.setVoyagerSpeed,
  );
  const setCameraMode = useSimStore((state) => state.setCameraMode);
  const jumpToMilestone = useSimStore(
    (state) => state.jumpToMilestone,
  );
  const setActiveMilestoneId = useSimStore(
    (state) => state.setActiveMilestoneId,
  );
  const toggleVoyagerOpticalView = useSimStore(
    (state) => state.toggleVoyagerOpticalView,
  );
  const toggleVoyagerLens = useSimStore(
    (state) => state.toggleVoyagerLens,
  );
  const toggleVoyagerVidicon = useSimStore(
    (state) => state.toggleVoyagerVidicon,
  );

  const scratch = useMemo(
    () => ({
      ship: new Vector3(),
      triton: new Vector3(),
    }),
    [],
  );

  if (cameraMode !== "VOYAGER_1989") {
    return null;
  }

  getVoyagerPosition(voyagerProgress, scratch.ship);
  computeTritonPosition3D(
    (getVoyagerEpochMs(voyagerProgress) - J2000_EPOCH_MS) / MS_PER_DAY,
    scratch.triton,
  );
  const distNeptuneKm = scratch.ship.length() * KM_PER_UNIT;
  const distTritonKm =
    scratch.ship.distanceTo(scratch.triton) * KM_PER_UNIT;

  const activeMilestone =
    getVoyagerMilestoneById(activeMilestoneId) ??
    getVoyagerMilestoneAtProgress(voyagerProgress);
  const scet = formatVoyagerScet(voyagerProgress);
  const lensFov = voyagerLensMode === "WAC" ? 32 : 10;

  const handleProgress = (value: number) => {
    const milestone = getVoyagerMilestoneAtProgress(value);
    setActiveMilestoneId(milestone.id);
    setVoyagerProgress(value);
  };

  const handleMilestone = (id: string) => {
    jumpToMilestone(id);
    neptuneAudio.playUiClick("select");
  };

  const handlePlayToggle = () => {
    setVoyagerPlaying(!voyagerPlaying);
    neptuneAudio.playUiClick("toggle");
  };

  const handleSpeed = (value: number) => {
    setVoyagerSpeed(value);
    neptuneAudio.playUiClick("toggle");
  };

  const handleOpticalToggle = () => {
    toggleVoyagerOpticalView();
    neptuneAudio.playUiClick("toggle");
  };

  const handleLensToggle = () => {
    toggleVoyagerLens();
    neptuneAudio.playUiClick("select");
  };

  const handleVidiconToggle = () => {
    toggleVoyagerVidicon();
    neptuneAudio.playUiClick("toggle");
  };

  const handleExit = () => {
    setCameraMode("ORBIT");
    neptuneAudio.playUiClick("select");
  };

  return (
    <div className="voyager-hud">
      {voyagerOpticalView ? (
        <div className="voyager-reticle" aria-live="polite">
          <span className="voyager-reticle-corner top-left" />
          <span className="voyager-reticle-corner top-right" />
          <span className="voyager-reticle-corner bottom-left" />
          <span className="voyager-reticle-corner bottom-right" />
          <div className="voyager-readout">
            <span>S/C</span>
            <strong>VOYAGER 2 (VGR-2)</strong>
            <span>SCET</span>
            <strong>1989-08-25 {scet} UTC</strong>
            <span>INST</span>
            <strong>{activeMilestone.instrument}</strong>
            <span>FOV</span>
            <strong>{lensFov}°</strong>
            <span>RANGE NEPTUNE</span>
            <strong>{formatInteger(distNeptuneKm)} KM</strong>
            <span>RANGE TRITON</span>
            <strong>{formatInteger(distTritonKm)} KM</strong>
            <span>V_REL</span>
            <strong>{formatDecimal(activeMilestone.relSpeedKms)} KM/S</strong>
          </div>
        </div>
      ) : null}

      <section className="voyager-timeline glass-panel">
        <div className="voyager-timeline-head">
          <button
            type="button"
            className="voyager-play-button"
            onClick={handlePlayToggle}
            aria-label={voyagerPlaying ? "Pausar sobrevuelo" : "Reproducir sobrevuelo"}
          >
            {voyagerPlaying ? "Ⅱ" : "▶"}
          </button>
          <div className="voyager-clock">
            <span>SCET · 25 AGO 1989</span>
            <strong>{scet}</strong>
          </div>
          <div className="voyager-speed">
            {[0.5, 1, 3].map((multiplier) => {
              const value = VOYAGER_BASE_SPEED * multiplier;
              const active = Math.abs(voyagerSpeed - value) < 1e-4;
              return (
                <button
                  key={multiplier}
                  type="button"
                  className={active ? "is-active" : ""}
                  onClick={() => handleSpeed(value)}
                  aria-pressed={active}
                >
                  {multiplier}×
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="voyager-exit"
            onClick={handleExit}
            aria-label="Volver a órbita libre"
          >
            ×
          </button>
        </div>

        <div className="voyager-track-wrap">
          <div className="voyager-track">
            <span
              className="voyager-track-fill"
              style={{ width: `${voyagerProgress * 100}%` }}
            />
            {VOYAGER_MILESTONES.map((milestone) => (
              <button
                key={milestone.id}
                type="button"
                className={`voyager-pin ${
                  activeMilestone.id === milestone.id ? "is-active" : ""
                }`}
                style={{ left: `${milestone.t * 100}%` }}
                onClick={() => handleMilestone(milestone.id)}
                aria-label={milestone.title}
                title={`${formatVoyagerMilestoneTime(milestone.utc)} · ${milestone.title}`}
              />
            ))}
          </div>
          <input
            className="voyager-scrubber"
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={voyagerProgress}
            onChange={(event) =>
              handleProgress(Number(event.currentTarget.value))
            }
            aria-label="Progreso del sobrevuelo Voyager 2"
          />
          <div className="voyager-track-labels">
            <span>00:00</span>
            <span>{VOYAGER_MISSION_END_LABEL}</span>
          </div>
        </div>

        <div className="voyager-info">
          <span className="voyager-info-time">
            {activeMilestone.utc}
          </span>
          <strong>{activeMilestone.title}</strong>
          <p>{activeMilestone.detail}</p>
        </div>

        <div className="voyager-optical-controls">
          <button
            type="button"
            className={voyagerOpticalView ? "is-active" : ""}
            onClick={handleOpticalToggle}
            aria-pressed={voyagerOpticalView}
          >
            {voyagerOpticalView
              ? "Vista Externa 3D"
              : "Vista Cámara ISS"}
          </button>
          <button
            type="button"
            disabled={!voyagerOpticalView}
            onClick={handleLensToggle}
          >
            Lente: {voyagerLensMode} {lensFov}°
          </button>
          <button
            type="button"
            className={
              voyagerVidiconFilter ? "is-active" : ""
            }
            disabled={!voyagerOpticalView}
            onClick={handleVidiconToggle}
            aria-pressed={voyagerVidiconFilter}
          >
            Filtro Vidicon 1989
          </button>
        </div>
      </section>
    </div>
  );
}
