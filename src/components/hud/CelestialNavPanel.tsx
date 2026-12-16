"use client";

import { useEffect, useState } from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  VOYAGER_GUIDE_STARS,
  type GuideStarDef,
} from "@/data/constellationsData";
import { starTrackerTelemetry } from "@/data/starTrackerTelemetry";
import { useSimStore } from "@/store/useSimStore";

interface StarSnapshot {
  id: string;
  occulted: boolean;
  coneAngleDeg: number;
}

interface TelemetrySnapshot {
  activeStarId: string | null;
  stars: StarSnapshot[];
}

const ROLE_LABELS: Record<GuideStarDef["role"], string> = {
  PRIMARY: "PRIMARIA",
  SECONDARY: "SECUNDARIA",
  BACKUP: "RESPALDO",
};

const ROLE_CLASSES: Record<GuideStarDef["role"], string> = {
  PRIMARY: "is-primary",
  SECONDARY: "is-secondary",
  BACKUP: "is-backup",
};

function formatAngle(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}°`;
}

function formatMagnitude(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

function snapshotsEqual(
  left: TelemetrySnapshot,
  right: TelemetrySnapshot,
): boolean {
  if (
    left.activeStarId !== right.activeStarId ||
    left.stars.length !== right.stars.length
  ) {
    return false;
  }
  for (let index = 0; index < left.stars.length; index += 1) {
    const a = left.stars[index];
    const b = right.stars[index];
    if (
      a.id !== b.id ||
      a.occulted !== b.occulted ||
      a.coneAngleDeg !== b.coneAngleDeg
    ) {
      return false;
    }
  }
  return true;
}

export function CelestialNavPanel() {
  const lookAtGuideStar = useSimStore(
    (state) => state.lookAtGuideStar,
  );
  const cameraMode = useSimStore((state) => state.cameraMode);
  const canAimGuideStar =
    cameraMode === "ORBIT" || cameraMode === "TRITON";
  const [open, setOpen] = useState(true);
  const [snapshot, setSnapshot] = useState<TelemetrySnapshot>({
    activeStarId: null,
    stars: [],
  });

  useEffect(() => {
    const update = () => {
      const next: TelemetrySnapshot = {
        activeStarId: starTrackerTelemetry.activeStarId,
        stars: VOYAGER_GUIDE_STARS.map((star) => {
          const entry = starTrackerTelemetry.entries[star.starId];
          return {
            id: star.starId,
            occulted: entry?.occulted ?? false,
            coneAngleDeg: entry?.coneAngleDeg ?? 0,
          };
        }),
      };
      setSnapshot((current) =>
        snapshotsEqual(current, next) ? current : next,
      );
    };
    update();
    if (!open) {
      return;
    }
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [open]);

  const handleLook = (star: GuideStarDef) => {
    if (!canAimGuideStar) {
      return;
    }
    lookAtGuideStar(star.starId);
    neptuneAudio.playStarLockCue(star.role === "PRIMARY");
  };

  return (
    <section
      className={`celestial-nav-panel glass-panel ${
        open ? "is-open" : "is-collapsed"
      }`}
      aria-label="Navegación celeste y Star Tracker"
    >
      <button
        type="button"
        className="celestial-nav-head"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="celestial-nav-body"
      >
        <span>
          NAVEGACIÓN CELESTE · VOYAGER 2 STAR TRACKER
        </span>
        <span className="celestial-nav-head-meta">
          <span className="signal-dot" />
          {snapshot.activeStarId
            ? snapshot.activeStarId.toUpperCase()
            : "STANDBY"}
          <span className="celestial-nav-chevron">
            {open ? "−" : "+"}
          </span>
        </span>
      </button>

      {open ? (
        <div id="celestial-nav-body" className="celestial-nav-body">
          {VOYAGER_GUIDE_STARS.map((star) => {
            const live = snapshot.stars.find(
              (entry) => entry.id === star.starId,
            );
            const active = snapshot.activeStarId === star.starId;
            return (
              <div
                key={star.starId}
                className={`celestial-star-row ${
                  active ? "is-active" : ""
                }`}
                title={star.descriptionEs}
              >
                <div className="celestial-star-line">
                  <span
                    className={`celestial-role ${ROLE_CLASSES[star.role]}`}
                    title={star.roleLabelEs}
                  >
                    {ROLE_LABELS[star.role]}
                  </span>
                  <span className="celestial-star-name">
                    {star.nameEs}
                    <span>{star.designationEs}</span>
                  </span>
                  <span
                    className={`celestial-status ${
                      live?.occulted ? "is-occulted" : "is-locked"
                    }`}
                  >
                    {live?.occulted
                      ? "OCULTA (NEPTUNO)"
                      : "LOCKED"}
                  </span>
                </div>
                <div className="celestial-star-line is-data">
                  <span>∠ Sol: {formatAngle(live?.coneAngleDeg ?? 0)}</span>
                  <span>mag {formatMagnitude(star.vMag)}</span>
                  <button
                    type="button"
                    className="celestial-look-button"
                    disabled={!canAimGuideStar}
                    onClick={() => handleLook(star)}
                  >
                    Apuntar
                  </button>
                </div>
              </div>
            );
          })}
          <p className="celestial-nav-note">
            AACS · actitud de 3 ejes · oclusión esferoide oblato
          </p>
        </div>
      ) : null}
    </section>
  );
}
