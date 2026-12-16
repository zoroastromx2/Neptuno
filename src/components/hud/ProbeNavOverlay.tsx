"use client";

import { memo, useEffect, useRef } from "react";
import { probeNavState } from "@/math/probeNavState";
import { useSimStore } from "@/store/useSimStore";

export const ProbeNavOverlay = memo(function ProbeNavOverlay() {
  const cameraMode = useSimStore((state) => state.cameraMode);
  const photoMode = useSimStore((state) => state.photoMode);
  const proRef = useRef<HTMLDivElement | null>(null);
  const proArrowRef = useRef<HTMLDivElement | null>(null);
  const retroRef = useRef<HTMLDivElement | null>(null);
  const retroArrowRef = useRef<HTMLDivElement | null>(null);
  const sasBadgeRef = useRef<HTMLDivElement | null>(null);
  const readoutsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (cameraMode !== "PILOT_PROBE" || photoMode) {
      return;
    }

    let rafId = 0;
    let lastTextMs = 0;

    const tick = (nowMs: number) => {
      const { prograde, retrograde } = probeNavState;
      const visible = probeNavState.speedKms > 0.05;

      if (proRef.current) {
        proRef.current.style.transform = `translate3d(${prograde.xPct}vw, ${prograde.yPct}vh, 0) translate(-50%, -50%)`;
        proRef.current.style.opacity = visible ? "1" : "0";
        if (proArrowRef.current) {
          proArrowRef.current.style.opacity = prograde.onScreen
            ? "0"
            : "0.9";
          proArrowRef.current.style.transform = `rotate(${prograde.edgeAngleDeg}deg)`;
        }
      }

      if (retroRef.current) {
        retroRef.current.style.transform = `translate3d(${retrograde.xPct}vw, ${retrograde.yPct}vh, 0) translate(-50%, -50%)`;
        retroRef.current.style.opacity = visible ? "1" : "0";
        if (retroArrowRef.current) {
          retroArrowRef.current.style.opacity =
            retrograde.onScreen ? "0" : "0.9";
          retroArrowRef.current.style.transform = `rotate(${retrograde.edgeAngleDeg}deg)`;
        }
      }

      if (nowMs - lastTextMs >= 120) {
        lastTextMs = nowMs;
        if (sasBadgeRef.current) {
          const active = probeNavState.autoStabilize;
          const firing = probeNavState.stabilizerFiring;
          sasBadgeRef.current.textContent = active
            ? firing
              ? "SAS ORBITAL · CIRCULARIZANDO"
              : "SAS ORBITAL · ÓRBITA ESTABLE"
            : "SAS INACTIVO · PULSA [X] PARA ESTABILIZAR";
          sasBadgeRef.current.dataset.state = active
            ? firing
              ? "firing"
              : "locked"
            : "idle";
        }
        if (readoutsRef.current) {
          const dv =
            probeNavState.circularSpeedKms -
            probeNavState.speedKms;
          const vrSign =
            probeNavState.radialSpeedKms >= 0 ? "+" : "";
          const dvSign = dv >= 0 ? "+" : "";
          readoutsRef.current.textContent =
            `V_ORB ${probeNavState.speedKms.toFixed(2)} km/s  ·  ` +
            `V_RAD ${vrSign}${probeNavState.radialSpeedKms.toFixed(2)} km/s  ·  ` +
            `ΔV_CIRC ${dvSign}${dv.toFixed(2)} km/s`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cameraMode, photoMode]);

  if (cameraMode !== "PILOT_PROBE" || photoMode) {
    return null;
  }

  return (
    <div className="probe-nav-overlay" aria-hidden="true">
      <div className="probe-nav-boresight">
        <svg
          width="56"
          height="24"
          viewBox="0 0 56 24"
          fill="none"
        >
          <path
            d="M4 12 H20 L28 19 L36 12 H52"
            stroke="#e2e8f0"
            strokeWidth="1.4"
          />
          <circle cx="28" cy="12" r="1.5" fill="#38bdf8" />
        </svg>
      </div>

      <div ref={proRef} className="probe-nav-marker probe-nav-pro">
        <div ref={proArrowRef} className="probe-nav-chevron">
          <span>▸</span>
        </div>
        <div className="probe-nav-icon">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
          >
            <circle
              cx="14"
              cy="14"
              r="6.5"
              stroke="#34d399"
              strokeWidth="1.6"
            />
            <circle cx="14" cy="14" r="1.6" fill="#34d399" />
            <line
              x1="14"
              y1="2"
              x2="14"
              y2="7.5"
              stroke="#34d399"
              strokeWidth="1.6"
            />
            <line
              x1="2"
              y1="14"
              x2="7.5"
              y2="14"
              stroke="#34d399"
              strokeWidth="1.6"
            />
            <line
              x1="20.5"
              y1="14"
              x2="26"
              y2="14"
              stroke="#34d399"
              strokeWidth="1.6"
            />
          </svg>
        </div>
        <span className="probe-nav-label is-pro">PRO</span>
      </div>

      <div ref={retroRef} className="probe-nav-marker probe-nav-retro">
        <div ref={retroArrowRef} className="probe-nav-chevron">
          <span>▸</span>
        </div>
        <div className="probe-nav-icon">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
          >
            <circle
              cx="14"
              cy="14"
              r="6.5"
              stroke="#fb923c"
              strokeWidth="1.6"
            />
            <line
              x1="10.5"
              y1="10.5"
              x2="17.5"
              y2="17.5"
              stroke="#fb923c"
              strokeWidth="1.5"
            />
            <line
              x1="17.5"
              y1="10.5"
              x2="10.5"
              y2="17.5"
              stroke="#fb923c"
              strokeWidth="1.5"
            />
            <line
              x1="14"
              y1="2"
              x2="14"
              y2="7.5"
              stroke="#fb923c"
              strokeWidth="1.6"
            />
            <line
              x1="4.5"
              y1="19.5"
              x2="8.8"
              y2="17"
              stroke="#fb923c"
              strokeWidth="1.6"
            />
            <line
              x1="23.5"
              y1="19.5"
              x2="19.2"
              y2="17"
              stroke="#fb923c"
              strokeWidth="1.6"
            />
          </svg>
        </div>
        <span className="probe-nav-label is-retro">RET</span>
      </div>

      <div className="probe-nav-status">
        <div
          ref={sasBadgeRef}
          data-state="idle"
          className="probe-nav-sas"
        >
          SAS INACTIVO · PULSA [X] PARA ESTABILIZAR
        </div>
        <div ref={readoutsRef} className="probe-nav-readouts">
          V_ORB 0.00 km/s · V_RAD +0.00 km/s · ΔV_CIRC +0.00 km/s
        </div>
      </div>
    </div>
  );
});
