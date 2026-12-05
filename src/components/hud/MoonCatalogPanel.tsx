"use client";

import {
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  neptuneAudio,
  type UiClickType,
} from "@/audio/NeptuneAudioEngine";
import {
  IRREGULAR_OUTER_MOONS,
  REGULAR_INNER_MOONS,
  getMoonById,
  getMoonOrbitTone,
  type MoonDef,
} from "@/data/neptuneMoonsCatalog";
import { MOON_ORBIT_SCALE_NOTE } from "@/math/keplerSolver";
import { useSimStore } from "@/store/useSimStore";

type MoonTab = "regular" | "irregular";

function formatInteger(value: number): string {
  return Math.round(Number.isFinite(value) ? value : 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatDecimal(value: number, digits = 2): string {
  return (Number.isFinite(value) ? value : 0)
    .toFixed(digits)
    .replace(".", ",");
}

function formatPeriod(days: number): string {
  const absolute = Math.abs(days);
  if (absolute >= 365.25) {
    return `${formatDecimal(absolute / 365.25, 1)} años`;
  }
  return `${formatDecimal(absolute, 2)} días`;
}

function formatEccentricity(value: number): string {
  const digits = value < 0.001 ? 6 : 4;
  return value
    .toFixed(digits)
    .replace(/0+$/, "")
    .replace(/\.$/, "")
    .replace(".", ",");
}

function formatAngle(value: number): string {
  return value
    .toFixed(3)
    .replace(/0+$/, "")
    .replace(/\.$/, "")
    .replace(".", ",");
}

function playClick(type: UiClickType): void {
  neptuneAudio.playUiClick(type);
}

export function MoonCatalogPanel() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<MoonTab>("regular");
  const showInnerMoons = useSimStore((state) => state.showInnerMoons);
  const showOuterMoons = useSimStore((state) => state.showOuterMoons);
  const showMoonOrbits = useSimStore((state) => state.showMoonOrbits);
  const showMoonLabels = useSimStore((state) => state.showMoonLabels);
  const selectedMoonId = useSimStore(
    (state) => state.selectedMoonId,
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
  const selectMoon = useSimStore((state) => state.selectMoon);
  const clearMoonFocus = useSimStore(
    (state) => state.clearMoonFocus,
  );
  const selectedMoon = getMoonById(selectedMoonId);

  const handleSelect = (
    moon: MoonDef,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    event.stopPropagation();
    playClick("select");
    selectMoon(moon.id);
    event.currentTarget.blur();
  };

  const handleReturn = (
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    playClick("select");
    clearMoonFocus();
    event.currentTarget.blur();
  };

  const handleToggle = (
    action: () => void,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    playClick("toggle");
    action();
    event.currentTarget.blur();
  };

  const moonList =
    tab === "regular" ? REGULAR_INNER_MOONS : IRREGULAR_OUTER_MOONS;

  return (
    <div className={`moon-catalog ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="moon-catalog-pill glass-panel"
        onClick={() => {
          playClick("toggle");
          setOpen((current) => !current);
        }}
        aria-expanded={open}
        aria-controls="moon-catalog-panel"
        aria-label="Abrir o cerrar catálogo de lunas"
      >
        <span
          className={`moon-catalog-dot ${
            selectedMoon
              ? `is-${getMoonOrbitTone(selectedMoon)}`
              : "is-neutral"
          }`}
          aria-hidden="true"
        />
        <span className="moon-catalog-title">LUNAS · 16</span>
        <span className="moon-catalog-current">
          {selectedMoon ? selectedMoon.nameEs : "SISTEMA NEPTUNIANO"}
        </span>
        <span className="moon-catalog-chevron" aria-hidden="true">
          {open ? "▾" : "▸"}
        </span>
      </button>

      {open ? (
        <section
          id="moon-catalog-panel"
          className="moon-catalog-panel glass-panel"
          aria-label="Catálogo de lunas de Neptuno"
        >
          <header className="moon-catalog-head">
            <span>CATÁLOGO DE SATÉLITES</span>
            <span>16 / 16</span>
          </header>

          <div className="moon-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "regular"}
              className={`moon-tab ${
                tab === "regular" ? "is-active" : ""
              }`}
              onClick={() => {
                playClick("toggle");
                setTab("regular");
              }}
            >
              REGULARES <span>7</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "irregular"}
              className={`moon-tab ${
                tab === "irregular" ? "is-active" : ""
              }`}
              onClick={() => {
                playClick("toggle");
                setTab("irregular");
              }}
            >
              IRREGULARES <span>9</span>
            </button>
          </div>

          <div className="moon-list">
            {moonList.map((moon) => (
              <button
                type="button"
                key={moon.id}
                className={`moon-row ${
                  selectedMoonId === moon.id ? "is-selected" : ""
                }`}
                onClick={(event) => handleSelect(moon, event)}
              >
                <span
                  className={`moon-dot is-${getMoonOrbitTone(moon)}`}
                  aria-hidden="true"
                />
                <span className="moon-row-name">{moon.nameEs}</span>
                <span className="moon-row-meta">
                  {formatDecimal(moon.radiusKm, 1)} km
                </span>
              </button>
            ))}
          </div>

          {tab === "irregular" ||
          selectedMoon?.category === "irregular" ? (
            <p className="moon-disclaimer">{MOON_ORBIT_SCALE_NOTE}</p>
          ) : null}

          <div className="moon-switches">
            <button
              type="button"
              className={`moon-switch ${
                showInnerMoons ? "is-on" : ""
              }`}
              aria-pressed={showInnerMoons}
              onClick={(event) =>
                handleToggle(toggleInnerMoons, event)
              }
            >
              REGULARES (7)
            </button>
            <button
              type="button"
              className={`moon-switch ${
                showOuterMoons ? "is-on" : ""
              }`}
              aria-pressed={showOuterMoons}
              onClick={(event) =>
                handleToggle(toggleOuterMoons, event)
              }
            >
              IRREGULARES (9)
            </button>
            <button
              type="button"
              className={`moon-switch ${
                showMoonOrbits ? "is-on" : ""
              }`}
              aria-pressed={showMoonOrbits}
              onClick={(event) =>
                handleToggle(toggleMoonOrbits, event)
              }
            >
              ÓRBITAS
            </button>
            <button
              type="button"
              className={`moon-switch ${
                showMoonLabels ? "is-on" : ""
              }`}
              aria-pressed={showMoonLabels}
              onClick={(event) =>
                handleToggle(toggleMoonLabels, event)
              }
            >
              ETIQUETAS
            </button>
          </div>

          {selectedMoon ? (
            <div className="moon-focus-card">
              <div className="moon-focus-head">
                <span>{selectedMoon.nameEs}</span>
                <span>{selectedMoon.nameEn}</span>
              </div>
              <div className="moon-facts">
                <div>
                  <span>Radio medio</span>
                  <strong>
                    {formatDecimal(selectedMoon.radiusKm, 1)} km
                  </strong>
                </div>
                <div>
                  <span>Semieje mayor</span>
                  <strong>
                    {formatInteger(selectedMoon.semiMajorAxisKm)} km
                  </strong>
                </div>
                <div>
                  <span>Excentricidad</span>
                  <strong>
                    {formatEccentricity(selectedMoon.eccentricity)}
                  </strong>
                </div>
                <div>
                  <span>Inclinación</span>
                  <strong>
                    {formatAngle(selectedMoon.inclinationDeg)}°
                  </strong>
                </div>
                <div>
                  <span>Período orbital</span>
                  <strong>{formatPeriod(selectedMoon.orbitalPeriodDays)}</strong>
                </div>
                <div>
                  <span>Sentido</span>
                  <strong>
                    {selectedMoon.direction === "prograde"
                      ? "Prógrada"
                      : "Retrógrada"}
                  </strong>
                </div>
                <div>
                  <span>Descubrimiento</span>
                  <strong>{selectedMoon.discoveryYear}</strong>
                </div>
              </div>
              <p className="moon-summary">{selectedMoon.summaryEs}</p>
              <button
                type="button"
                className="moon-return"
                onClick={handleReturn}
              >
                VOLVER A NEPTUNO
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
