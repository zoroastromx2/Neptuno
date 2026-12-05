"use client";

import dynamic from "next/dynamic";
import { NeptuneHUD } from "@/components/hud/NeptuneHUD";
import { PhotoModeControls } from "@/components/hud/PhotoModeControls";
import { VoyagerMissionHUD } from "@/components/hud/VoyagerMissionHUD";
import { useSimStore } from "@/store/useSimStore";

const NeptuneExperience = dynamic(
  () => import("@/components/scene/NeptuneExperience"),
  {
    ssr: false,
    loading: () => (
      <div className="scene-loading" role="status" aria-live="polite">
        <div className="loading-orbit" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="loading-copy">
          <span className="loading-kicker">INICIANDO NÚCLEO TSL</span>
          <strong>NEPTUNO · ADAMS</strong>
          <span className="loading-detail">
            WebGPU / Rapier / síntesis de audio
          </span>
        </div>
        <div className="loading-track" aria-hidden="true">
          <span />
        </div>
      </div>
    ),
  },
);

export default function Home() {
  const photoMode = useSimStore((state) => state.photoMode);

  return (
    <main
      className={`app-shell ${photoMode ? "is-photo-mode" : ""}`}
    >
      <div className="scene-stage">
        <NeptuneExperience />
        <div className="scene-vignette" aria-hidden="true" />
        <div className="scene-grain" aria-hidden="true" />
      </div>
      <div className="hud-stage">
        <NeptuneHUD />
        <VoyagerMissionHUD />
      </div>
      <PhotoModeControls />
    </main>
  );
}
