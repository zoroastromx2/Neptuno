"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
} from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  NEPTUNE_EPHEMERIS_EVENTS,
  type NeptuneEphemerisEvent,
} from "@/data/neptuneEvents";
import {
  computeSubSolarLatitudeDeg,
  getNeptuneSeasonLabelEs,
} from "@/math/neptuneSeasons";
import { simClock } from "@/math/simClock";
import type { TritonEventKind } from "@/math/tritonEventFinder";
import { useSimStore } from "@/store/useSimStore";

const MONTHS_ES = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
] as const;

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

function formatUtc(epochMs: number): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }
  return `${new Date(epochMs)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19)} UTC`;
}

function formatEventDate(epochMs: number): string {
  const date = new Date(epochMs);
  return `${pad(date.getUTCDate())} ${
    MONTHS_ES[date.getUTCMonth()]
  } ${date.getUTCFullYear()}`;
}

function formatRate(rateSecPerSec: number): string {
  if (rateSecPerSec === 3_600) {
    return "1 h/s";
  }
  if (rateSecPerSec === 1_800) {
    return "30 min/s";
  }
  if (rateSecPerSec === 60) {
    return "1 min/s";
  }
  if (rateSecPerSec === 180) {
    return "3 min/s";
  }
  if (rateSecPerSec === 300) {
    return "5 min/s";
  }
  return `${rateSecPerSec.toFixed(0)} s/s`;
}

function formatSignedDegrees(value: number): string {
  if (Math.abs(value) < 0.05) {
    return "0.0°";
  }
  const rounded = value.toFixed(1);
  return `${value > 0 ? "+" : ""}${rounded}°`;
}

function toDateTimeLocalValue(epochMs: number): string {
  const date = new Date(epochMs);
  return `${date.getUTCFullYear()}-${pad(
    date.getUTCMonth() + 1,
  )}-${pad(date.getUTCDate())}T${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())}:${pad(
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

function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  );
}

export function EventsEphemerisPanel() {
  const eventsPanelOpen = useSimStore(
    (state) => state.eventsPanelOpen,
  );
  const activeEphemerisId = useSimStore(
    (state) => state.activeEphemerisId,
  );
  const lastFoundTritonEvent = useSimStore(
    (state) => state.lastFoundTritonEvent,
  );
  const timeWarpVersion = useSimStore(
    (state) => state.timeWarpVersion,
  );
  const toggleEventsPanel = useSimStore(
    (state) => state.toggleEventsPanel,
  );
  const jumpToEphemerisEvent = useSimStore(
    (state) => state.jumpToEphemerisEvent,
  );
  const searchAndJumpTritonEvent = useSimStore(
    (state) => state.searchAndJumpTritonEvent,
  );
  const reframeLastTritonEvent = useSimStore(
    (state) => state.reframeLastTritonEvent,
  );
  const setCameraMode = useSimStore(
    (state) => state.setCameraMode,
  );
  const jumpToEpochMs = useSimStore(
    (state) => state.jumpToEpochMs,
  );

  const [seasonLabel, setSeasonLabel] = useState(() =>
    getNeptuneSeasonLabelEs(simClock.daysSinceJ2000),
  );
  const [subSolarLatitude, setSubSolarLatitude] =
    useState(() =>
      computeSubSolarLatitudeDeg(
        simClock.daysSinceJ2000,
      ),
    );
  const [dateInput, setDateInput] = useState("");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.code !== "KeyT" ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }
      event.preventDefault();
      useSimStore.getState().toggleEventsPanel();
      neptuneAudio.playUiClick("toggle");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () =>
      window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!eventsPanelOpen) {
      return;
    }
    const update = () => {
      const days = simClock.daysSinceJ2000;
      setSeasonLabel(getNeptuneSeasonLabelEs(days));
      setSubSolarLatitude(
        computeSubSolarLatitudeDeg(days),
      );
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [eventsPanelOpen]);

  useEffect(() => {
    if (eventsPanelOpen) {
      setDateInput(
        toDateTimeLocalValue(simClock.epochMs),
      );
    }
  }, [eventsPanelOpen, timeWarpVersion]);

  if (!eventsPanelOpen) {
    return null;
  }

  const activeEvent =
    NEPTUNE_EPHEMERIS_EVENTS.find(
      (event) => event.id === activeEphemerisId,
    ) ?? null;
  const parsedDate = parseDateTimeLocalUtc(dateInput);
  const canJumpToDate = Number.isFinite(parsedDate);

  const handleClose = () => {
    neptuneAudio.playUiClick("toggle");
    toggleEventsPanel();
  };

  const handleEvent = (event: NeptuneEphemerisEvent) => {
    jumpToEphemerisEvent(event.id);
  };

  const handleVoyager = () => {
    jumpToEphemerisEvent("voyager2_1989");
    setCameraMode("VOYAGER_1989");
  };

  const handleSearch = (
    kind: TritonEventKind,
    direction: 1 | -1,
  ) => {
    searchAndJumpTritonEvent(kind, direction);
  };

  const handleDateSubmit = () => {
    if (!canJumpToDate) {
      return;
    }
    jumpToEpochMs(parsedDate);
    neptuneAudio.playEphemerisCue("epoch");
  };

  return (
    <section
      className="events-panel glass-panel"
      role="dialog"
      aria-label="Eventos y efemérides de Neptuno"
    >
      <header className="events-panel-head">
        <div className="events-panel-title">
          <span>EVENTOS Y EFEMÉRIDES · NEPTUNO</span>
          <div className="events-season-pill">
            <span>{seasonLabel}</span>
            <span>
              Lat. Subsolar{" "}
              {formatSignedDegrees(subSolarLatitude)}
            </span>
          </div>
        </div>
        <div className="events-panel-actions">
          <span className="events-hotkey">[T]</span>
          <button
            type="button"
            className="events-close"
            onClick={handleClose}
            aria-label="Cerrar eventos y efemérides"
          >
            ×
          </button>
        </div>
      </header>

      <div className="events-panel-body">
        <section className="events-section">
          <div className="events-section-head">
            <span>HITOS HISTÓRICOS Y ESTACIONALES</span>
            <span>6 / 6</span>
          </div>
          <div className="ephemeris-grid">
            {NEPTUNE_EPHEMERIS_EVENTS.map((event) => (
              <div
                key={event.id}
                className={`ephemeris-card ${
                  activeEphemerisId === event.id
                    ? "is-active"
                    : ""
                }`}
              >
                <button
                  type="button"
                  className="ephemeris-event-button"
                  onClick={() => handleEvent(event)}
                  aria-pressed={
                    activeEphemerisId === event.id
                  }
                >
                  <span className="ephemeris-event-title">
                    {event.titleEs}
                  </span>
                  <span className="ephemeris-event-meta">
                    {formatEventDate(event.epochMs)} ·{" "}
                    {formatRate(event.recommendedRate)}
                  </span>
                </button>
                {event.voyagerOption ? (
                  <button
                    type="button"
                    className="ephemeris-secondary"
                    onClick={handleVoyager}
                  >
                    Abrir Sobrevuelo 3D
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <p className="ephemeris-caption">
            {activeEvent
              ? activeEvent.descriptionEs
              : "Selecciona un hito para sincronizar la iluminación, las capas y el encuadre."}
          </p>
        </section>

        <section className="events-section">
          <div className="events-section-head">
            <span>
              BUSCADOR DE TRÁNSITOS Y OCULTACIONES DE TRITÓN
            </span>
            <span>ANALÍTICO</span>
          </div>
          <div className="ephemeris-search-grid">
            <div className="ephemeris-search-block">
              <div className="ephemeris-search-label">
                <span>SOMBRA DE TRITÓN SOBRE NEPTUNO</span>
                <em>TRÁNSITO SOLAR</em>
              </div>
              <div className="ephemeris-search-actions">
                <button
                  type="button"
                  onClick={() =>
                    handleSearch("TRANSIT_SHADOW", -1)
                  }
                >
                  ◀ Anterior
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSearch("TRANSIT_SHADOW", 1)
                  }
                >
                  Siguiente Tránsito ▶
                </button>
              </div>
            </div>
            <div className="ephemeris-search-block">
              <div className="ephemeris-search-label">
                <span>ECLIPSE / OCULTACIÓN DE TRITÓN</span>
                <em>SOMBRA DE NEPTUNO</em>
              </div>
              <div className="ephemeris-search-actions">
                <button
                  type="button"
                  onClick={() =>
                    handleSearch("OCCULTATION", -1)
                  }
                >
                  ◀ Anterior
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSearch("OCCULTATION", 1)
                  }
                >
                  Siguiente Eclipse ▶
                </button>
              </div>
            </div>
          </div>

          {lastFoundTritonEvent ? (
            <div className="ephemeris-result">
              <div className="ephemeris-result-head">
                <span
                  className={`ephemeris-result-badge ${
                    lastFoundTritonEvent.kind ===
                    "TRANSIT_SHADOW"
                      ? "is-transit"
                      : "is-occultation"
                  }`}
                >
                  {lastFoundTritonEvent.kind ===
                  "TRANSIT_SHADOW"
                    ? "TRÁNSITO SOLAR"
                    : "ECLIPSE LUNAR"}
                </span>
                <span>
                  {formatUtc(
                    lastFoundTritonEvent.midEpochMs,
                  )}
                </span>
              </div>
              <div className="ephemeris-result-meta">
                <span>
                  Duración ~
                  {lastFoundTritonEvent.durationMinutes.toFixed(
                    0,
                  )}{" "}
                  min
                </span>
                <span>
                  Lat. Sombra{" "}
                  {formatSignedDegrees(
                    lastFoundTritonEvent.shadowLatitudeDeg,
                  )}
                </span>
                <span>
                  Impacto{" "}
                  {lastFoundTritonEvent.minImpactParamRN.toFixed(
                    2,
                  )}{" "}
                  R_N
                </span>
              </div>
              <button
                type="button"
                className="ephemeris-reframe"
                onClick={reframeLastTritonEvent}
              >
                Re-encuadrar
              </button>
            </div>
          ) : (
            <p className="ephemeris-empty">
              El buscador usa el mismo campo solar y la misma
              posición de Tritón que los sombreadores TSL.
            </p>
          )}
        </section>
      </div>

      <footer className="events-panel-footer">
        <span>SALTAR A FECHA · UTC</span>
        <div className="events-date-row">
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
      </footer>
    </section>
  );
}
