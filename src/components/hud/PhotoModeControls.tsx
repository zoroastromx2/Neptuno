"use client";

import { useEffect } from "react";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import { useSimStore } from "@/store/useSimStore";

function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 7.5h3.2l1.5-2.1h6.6l1.5 2.1H20a1 1 0 0 1 1 1v9.6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle
        cx="12"
        cy="13"
        r="3.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function PhotoModeControls() {
  const photoMode = useSimStore((state) => state.photoMode);
  const togglePhotoMode = useSimStore((state) => state.togglePhotoMode);
  const requestPhotoCapture = useSimStore(
    (state) => state.requestPhotoCapture,
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.code !== "KeyH" ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTextInput(event.target)
      ) {
        return;
      }
      event.preventDefault();
      useSimStore.getState().togglePhotoMode();
      neptuneAudio.playUiClick("toggle");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleToggle = () => {
    togglePhotoMode();
    neptuneAudio.playUiClick("toggle");
  };

  const handleCapture = () => {
    requestPhotoCapture();
    neptuneAudio.playUiClick("select");
  };

  return (
    <div className={`photo-dock ${photoMode ? "is-active" : ""}`}>
      {photoMode ? (
        <>
          <div className="photo-dock-label">
            <span>MODO FOTO</span>
            <span>H · SALIR</span>
          </div>
          <button
            type="button"
            className="photo-shutter"
            onClick={handleCapture}
            aria-label="Descargar captura del canvas"
          >
            <span className="photo-shutter-icon" aria-hidden="true" />
            CAPTURAR
          </button>
          <button
            type="button"
            className="photo-exit"
            onClick={handleToggle}
            aria-label="Salir del modo foto (H)"
          >
            ×
          </button>
        </>
      ) : (
        <button
          type="button"
          className="photo-enter"
          onClick={handleToggle}
          aria-label="Activar modo foto (H)"
          title="Modo foto · H"
        >
          <CameraIcon />
          <span className="photo-enter-key">H</span>
        </button>
      )}
    </div>
  );
}
