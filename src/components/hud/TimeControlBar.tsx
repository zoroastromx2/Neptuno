"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
} from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  HISTORICAL_TIME_JUMPS,
  SIM_RATE_PRESETS,
  simClock,
} from "@/math/simClock";
import { useSimStore } from "@/store/useSimStore";

const RATE_CHIPS = [
  { value: 1, label: "Real" },
  { value: 60, label: "1m/s" },
  { value: 3_600, label: "1h/s" },
  { value: 86_400, label: "1d/s" },
  { value: 2_592_000, label: "30d/s" },
  { value: 31_557_600, label: "1a/s" },
] as const;

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

function formatUtc(epochMs: number): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }
  try {
    return `${new Date(epochMs)
      .toISOString()
      .replace("T", " ")
      .slice(0, 19)} UTC`;
  } catch {
    return "—";
  }
}

function toDateTimeLocalValue(epochMs: number): string {
  const date = new Date(epochMs);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(
    date.getUTCSeconds(),
  )}`;
}

function parseDateTimeLocalUtc(value: string): number {
  if (!value) {
    return Number.NaN;
  }
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  return Date.parse(`${withSeconds}Z`);
}

function formatRateLabel(
  rateSecPerSec: number,
  isPaused: boolean,
  isLiveRealTime: boolean,
): string {
  if (isPaused) {
    return "PAUSA";
  }
  if (isLiveRealTime && rateSecPerSec === 1) {
    return "TIEMPO REAL · 1 s/s";
  }
  const preset = SIM_RATE_PRESETS.find(
    (item) => item.value === rateSecPerSec,
  );
  return preset?.label ?? `${rateSecPerSec.toFixed(2)} s/s`;
}

function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  );
}

function cue(
  rateSecPerSec: number,
  isPaused: boolean,
  liveSync = false,
): void {
  neptuneAudio.playTimeWarpCue(rateSecPerSec, isPaused, liveSync);
}

export function TimeControlBar() {
  const isPaused = useSimStore((state) => state.isPaused);
  const isLiveRealTime = useSimStore(
    (state) => state.isLiveRealTime,
  );
  const simRateSecPerSec = useSimStore(
    (state) => state.simRateSecPerSec,
  );
  const cameraMode = useSimStore((state) => state.cameraMode);
  const timeWarpVersion = useSimStore(
    (state) => state.timeWarpVersion,
  );
  const outerMoonSpeedMultiplier = useSimStore(
    (state) => state.outerMoonSpeedMultiplier,
  );
  const togglePaused = useSimStore((state) => state.togglePaused);
  const setSimRate = useSimStore((state) => state.setSimRate);
  const stepSimRate = useSimStore((state) => state.stepSimRate);
  const syncToLiveRealTime = useSimStore(
    (state) => state.syncToLiveRealTime,
  );
  const jumpToEpochMs = useSimStore(
    (state) => state.jumpToEpochMs,
  );
  const setOuterMoonSpeedMultiplier = useSimStore(
    (state) => state.setOuterMoonSpeedMultiplier,
  );

  const [utc, setUtc] = useState("—");
  const [dateOpen, setDateOpen] = useState(false);
  const [dateInput, setDateInput] = useState("");

  useEffect(() => {
    let last = "";
    const update = () => {
      const next = formatUtc(simClock.epochMs);
      if (next !== last) {
        last = next;
        setUtc(next);
      }
    };
    update();
    const timer = window.setInterval(update, 150);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setUtc(formatUtc(simClock.epochMs));
  }, [timeWarpVersion]);

  useEffect(() => {
    if (dateOpen) {
      setDateInput(toDateTimeLocalValue(simClock.epochMs));
    }
  }, [dateOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }

      if (event.code === "KeyP") {
        event.preventDefault();
        const state = useSimStore.getState();
        state.togglePaused();
        cue(state.simRateSecPerSec, !state.isPaused);
        return;
      }

      if (
        event.code === "BracketLeft" ||
        event.code === "BracketRight"
      ) {
        event.preventDefault();
        const state = useSimStore.getState();
        const direction = event.code === "BracketLeft" ? -1 : 1;
        state.stepSimRate(direction);
        const next = useSimStore.getState();
        cue(next.simRateSecPerSec, next.isPaused);
        return;
      }

      if (event.code === "Digit0" || event.code === "Numpad0") {
        event.preventDefault();
        useSimStore.getState().syncToLiveRealTime();
        cue(1, false, true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isLiveActive = isLiveRealTime && !isPaused;
  const rateLabel = formatRateLabel(
    simRateSecPerSec,
    isPaused,
    isLiveRealTime,
  );
  const isPiloting = cameraMode === "PILOT_PROBE";
  const parsedDate = parseDateTimeLocalUtc(dateInput);
  const canJumpToDate = Number.isFinite(parsedDate);

  const handlePause = () => {
    const state = useSimStore.getState();
    togglePaused();
    cue(state.simRateSecPerSec, !state.isPaused);
  };

  const handleStep = (direction: -1 | 1) => {
    stepSimRate(direction);
    const state = useSimStore.getState();
    cue(state.simRateSecPerSec, state.isPaused);
  };

  const handleRate = (rate: number) => {
    setSimRate(rate);
    cue(rate, false);
  };

  const handleLive = () => {
    syncToLiveRealTime();
    cue(1, false, true);
    setDateOpen(false);
  };

  const handleJump = (epochMs: number) => {
    jumpToEpochMs(epochMs);
    const state = useSimStore.getState();
    cue(state.simRateSecPerSec, state.isPaused, true);
    setDateOpen(false);
  };

  const handleDateSubmit = () => {
    if (!canJumpToDate) {
      return;
    }
    handleJump(parsedDate);
  };

  const handleDateToggle = () => {
    setDateOpen((current) => !current);
  };

  const handleOuterBoost = () => {
    const next =
      outerMoonSpeedMultiplier === 1 ? 120 : 1;
    setOuterMoonSpeedMultiplier(next);
    cue(simRateSecPerSec, isPaused);
  };

  return (
    <section
      className="time-control-bar glass-panel"
      aria-label="Control de tiempo de la simulación"
    >
      <div className="time-control-main">
        <div className="time-clock-block">
          <span className="time-utc">{utc}</span>
          <span
            className={`time-live-badge ${
              isLiveActive ? "is-live" : ""
            }`}
          >
            {isLiveActive ? (
              <span className="signal-dot" aria-hidden="true" />
            ) : null}
            {isLiveActive ? "LIVE" : "SIM"}
          </span>
          <span className="time-rate">{rateLabel}</span>
        </div>

        <div className="time-transport">
          <button
            type="button"
            className="time-transport-button"
            onClick={() => handleStep(-1)}
            aria-label="Reducir velocidad temporal"
            title="Velocidad temporal anterior"
          >
            ‹‹
          </button>
          <button
            type="button"
            className={`time-transport-button time-play-button ${
              isPaused ? "is-paused" : ""
            }`}
            onClick={handlePause}
            aria-label={isPaused ? "Reanudar tiempo" : "Pausar tiempo"}
            title={isPaused ? "Reanudar (P)" : "Pausar (P)"}
          >
            {isPaused ? "▶" : "Ⅱ"}
          </button>
          <button
            type="button"
            className="time-transport-button"
            onClick={() => handleStep(1)}
            aria-label="Aumentar velocidad temporal"
            title="Velocidad temporal siguiente"
          >
            ››
          </button>
          <button
            type="button"
            className={`time-live-button ${
              isLiveActive ? "is-active" : ""
            }`}
            onClick={handleLive}
            aria-pressed={isLiveActive}
            title="Sincronizar con la hora real UTC (0)"
          >
            LIVE
          </button>
        </div>
      </div>

      <div className="time-control-lower">
        <div className="time-rate-chips" aria-label="Velocidades temporales">
          {RATE_CHIPS.map((chip) => {
            const active =
              Math.abs(simRateSecPerSec - chip.value) < 1e-6;
            return (
              <button
                type="button"
                key={chip.value}
                className={`time-rate-chip ${
                  active ? "is-active" : ""
                }`}
                aria-pressed={active}
                onClick={() => handleRate(chip.value)}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={`time-outer-toggle ${
            outerMoonSpeedMultiplier > 1 ? "is-active" : ""
          }`}
          onClick={handleOuterBoost}
          aria-pressed={outerMoonSpeedMultiplier > 1}
          title="Acelerar únicamente las lunas exteriores"
        >
          EXT {outerMoonSpeedMultiplier}×
        </button>
        <button
          type="button"
          className="time-date-toggle"
          onClick={handleDateToggle}
          aria-expanded={dateOpen}
          aria-haspopup="dialog"
          title="Saltar a una fecha UTC"
        >
          📅 Fecha
        </button>
      </div>

      {isPiloting ? (
        <div className="time-physics-badge">
          Piloto 6-DOF: física en tiempo real
        </div>
      ) : null}

      {dateOpen ? (
        <div
          className="time-date-popover glass-panel"
          role="dialog"
          aria-label="Saltar a fecha UTC"
        >
          <div className="time-date-heading">
            <span>SALTAR A FECHA · UTC</span>
            <button
              type="button"
              className="time-date-close"
              onClick={() => setDateOpen(false)}
              aria-label="Cerrar selector de fecha"
            >
              ×
            </button>
          </div>
          <div className="time-date-row">
            <input
              type="datetime-local"
              step={1}
              value={dateInput}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                setDateInput(event.currentTarget.value)
              }
              aria-label="Fecha y hora UTC"
            />
            <button
              type="button"
              onClick={handleDateSubmit}
              disabled={!canJumpToDate}
            >
              Ir a fecha
            </button>
          </div>
          <div className="time-date-presets">
            <button
              type="button"
              onClick={handleLive}
            >
              Ahora (UTC)
            </button>
            {HISTORICAL_TIME_JUMPS.map((preset) => (
              <button
                type="button"
                key={preset.id}
                onClick={() => handleJump(preset.epochMs)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
