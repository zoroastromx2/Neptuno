"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useSimStore,
  type RenderBackendType,
} from "@/store/useSimStore";

interface BackendLike {
  isWebGPUBackend?: boolean;
  isWebGLBackend?: boolean;
}

interface RenderInfoLike {
  render?: {
    calls?: number;
    drawCalls?: number;
    triangles?: number;
  };
}

function detectBackend(gl: unknown): RenderBackendType {
  const backend = (gl as { backend?: BackendLike }).backend;
  if (backend?.isWebGPUBackend) {
    return "WebGPU";
  }
  if (backend?.isWebGLBackend) {
    return "WebGL2 (Fallback)";
  }
  return "Initializing";
}

export function RenderDiagnosticsProbe() {
  const gl = useThree((state) => state.gl);
  const frameCountRef = useRef(0);
  const accumulatedDeltaRef = useRef(0);
  const lastFlushTimeRef = useRef(0);
  const hasSampledRef = useRef(false);

  useEffect(() => {
    const current = useSimStore.getState().diagnostics;
    useSimStore.getState().updateRenderDiagnostics({
      backend: detectBackend(gl),
      fps: current.fps,
      frameTimeMs: current.frameTimeMs,
      drawCalls: current.drawCalls,
      triangles: current.triangles,
    });
  }, [gl]);

  useFrame((state, delta) => {
    frameCountRef.current += 1;
    accumulatedDeltaRef.current += Math.min(delta, 0.5);

    const diagnosticsOpen =
      useSimStore.getState().diagnosticsOpen;
    const interval = !hasSampledRef.current
      ? 0.25
      : diagnosticsOpen
        ? 0.25
        : 1;
    const elapsed = state.clock.elapsedTime;

    if (
      frameCountRef.current === 0 ||
      elapsed - lastFlushTimeRef.current < interval
    ) {
      return;
    }

    const frames = frameCountRef.current;
    const accumulated = accumulatedDeltaRef.current;
    const fps =
      accumulated > 0 ? Math.round(frames / accumulated) : 0;
    const frameTimeMs =
      frames > 0
        ? Number(((accumulated / frames) * 1000).toFixed(1))
        : 0;
    const renderInfo = (
      gl as unknown as { info?: RenderInfoLike }
    ).info?.render;
    const drawCalls =
      renderInfo?.drawCalls ?? renderInfo?.calls ?? 0;
    const triangles = renderInfo?.triangles ?? 0;

    useSimStore.getState().updateRenderDiagnostics({
      backend: detectBackend(gl),
      fps,
      frameTimeMs,
      drawCalls,
      triangles,
    });

    frameCountRef.current = 0;
    accumulatedDeltaRef.current = 0;
    lastFlushTimeRef.current = elapsed;
    hasSampledRef.current = true;
  }, 2);

  return null;
}
