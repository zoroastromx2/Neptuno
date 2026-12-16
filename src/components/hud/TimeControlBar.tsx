"use client";

import {
  useEffect,
  useState,
} from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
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
  const eventsPanelOpen = useSimStore(
    (state) => state.eventsPanelOpen,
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
  const toggleEventsPanel = useSimStore(
    (state) => state.toggleEventsPanel,
  );
  const setOuterMoonSpeedMultiplier = useSimStore(
    (state) => state.setOuterMoonSpeedMultiplier,
  );

  const [utc, setUtc] = useState("—");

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
        if (
          useSimStore.getState().cameraMode === "PILOT_PROBE"
        ) {
          return;
        }
        event.preventDefault();
        const state = useSimStore.getState();
        const direction = event.code === "BracketLeft" ? -1 : 1;
        state.stepSimRate(direction);
        const next = useSimStore.getState();
        cue(next.simRateSecPerSec, next.isPaused);
        return;
      }

      if (event.code === "Digit0" || event.code === "Numpad0") {
        if (
          useSimStore.getState().cameraMode === "PILOT_PROBE"
        ) {
          return;
        }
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

  const handlePause = () => {
    const state = useSimStore.getState();
    togglePaused();
    cue(state.simRateSecPerSec, !state.isPaused);
  };

  const handleStep = (direction: -1 | 1) => {
    if (isPiloting) {
      return;
    }
    stepSimRate(direction);
    const state = useSimStore.getState();
    cue(state.simRateSecPerSec, state.isPaused);
  };

  const handleRate = (rate: number) => {
    if (isPiloting) {
      return;
    }
    setSimRate(rate);
    cue(rate, false);
  };

  const handleLive = () => {
    if (isPiloting) {
      return;
    }
    syncToLiveRealTime();
    cue(1, false, true);
  };

  const handleEventsToggle = () => {
    toggleEventsPanel();
    neptuneAudio.playUiClick("toggle");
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
            disabled={isPiloting}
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
            disabled={isPiloting}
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
            disabled={isPiloting}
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
                disabled={isPiloting}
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
          className={`time-date-toggle ${
            eventsPanelOpen ? "is-active" : ""
          }`}
          onClick={handleEventsToggle}
          aria-expanded={eventsPanelOpen}
          aria-haspopup="dialog"
          title="Eventos y efemérides (T)"
        >
          ✨ Eventos
        </button>
      </div>

      {isPiloting ? (
        <div className="time-physics-badge">
          Piloto 6-DOF: física en tiempo real
        </div>
      ) : null}

    </section>
  );
}
