"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useSimStore } from "@/store/useSimStore";

function downloadCanvas(canvas: HTMLCanvasElement): void {
  canvas.toBlob((blob) => {
    if (!blob) {
      console.warn("[NEPTUNO] No se pudo generar la captura del canvas.");
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .slice(0, 19);
    link.href = url;
    link.download = `neptuno-${stamp}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }, "image/png");
}

export function PhotoCapture() {
  const gl = useThree((state) => state.gl);
  const pendingRef = useRef(false);

  useEffect(() => {
    return useSimStore.subscribe((state, previous) => {
      if (state.photoCaptureRequest !== previous.photoCaptureRequest) {
        pendingRef.current = true;
      }
    });
  }, []);

  useFrame(() => {
    if (!pendingRef.current) {
      return;
    }
    pendingRef.current = false;
    downloadCanvas(gl.domElement);
  }, 2);

  return null;
}
