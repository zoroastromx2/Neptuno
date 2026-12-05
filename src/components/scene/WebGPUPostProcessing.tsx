"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector2 } from "three";
import { RenderPipeline, type Renderer } from "three/webgpu";
import { pass, uniform } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { applyVoyagerVidicon } from "@/shaders/tsl/voyagerVidiconNode";
import { applySunAnamorphicFlare } from "@/shaders/tsl/sunAnamorphicFlareNode";
import { sunFlareState } from "@/math/sunFlareState";
import { useSimStore } from "@/store/useSimStore";

export function WebGPUPostProcessing() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const vidiconEnabled = useSimStore(
    (state) =>
      state.cameraMode === "VOYAGER_1989" &&
      state.voyagerOpticalView &&
      state.voyagerVidiconFilter,
  );
  const uVidiconEnabled = useMemo(() => uniform(0), []);
  const uResolution = useMemo(
    () => uniform(new Vector2(1, 1)),
    [],
  );
  const uSunScreenPos = useMemo(
    () => uniform(new Vector2(0.5, 0.5)),
    [],
  );
  const uFlareStrength = useMemo(() => uniform(1), []);
  const uLimbGrazing = useMemo(() => uniform(0), []);
  const uFovScale = useMemo(() => uniform(1), []);
  const flareStrengthRef = useRef(0);

  useEffect(() => {
    uVidiconEnabled.value = vidiconEnabled ? 1 : 0;
  }, [uVidiconEnabled, vidiconEnabled]);

  useEffect(() => {
    uResolution.value.set(size.width, size.height);
  }, [size.height, size.width, uResolution]);

  const postProcessing = useMemo(() => {
    const renderer = gl as unknown as Renderer;
    const pipeline = new RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const scenePassColor = scenePass.getTextureNode("output");
    const bloomPass = bloom(scenePassColor, 0.7, 0.38, 0.86);
    const withFlare = applySunAnamorphicFlare(
      scenePassColor.add(bloomPass),
      uSunScreenPos,
      uResolution,
      uFlareStrength,
      uLimbGrazing,
      uFovScale,
    );
    pipeline.outputNode = applyVoyagerVidicon(
      withFlare,
      uVidiconEnabled,
      uResolution,
    );
    return { pipeline, scenePass, bloomPass };
  }, [
    camera,
    gl,
    scene,
    uFlareStrength,
    uFovScale,
    uLimbGrazing,
    uResolution,
    uSunScreenPos,
    uVidiconEnabled,
  ]);

  useEffect(() => {
    return () => {
      postProcessing.bloomPass.dispose();
      postProcessing.scenePass.dispose();
      postProcessing.pipeline.dispose();
    };
  }, [postProcessing]);

  useFrame((_state, delta) => {
    const store = useSimStore.getState();
    const vidiconAttenuation =
      store.cameraMode === "VOYAGER_1989" &&
      store.voyagerOpticalView &&
      store.voyagerVidiconFilter;
    const visibility =
      sunFlareState.inFrontOfCamera *
      sunFlareState.sunVisibility;
    const targetStrength = store.showAnamorphicFlare
      ? visibility * (vidiconAttenuation ? 0.35 : 1)
      : 0;
    const damping = 1 - Math.exp(-delta * 10);
    flareStrengthRef.current +=
      (targetStrength - flareStrengthRef.current) * damping;

    uSunScreenPos.value.set(
      sunFlareState.screenX,
      sunFlareState.screenY,
    );
    uFlareStrength.value = flareStrengthRef.current;
    uLimbGrazing.value = sunFlareState.limbGrazing;
    uFovScale.value = sunFlareState.fovScale;
    postProcessing.pipeline.render();
  }, 1);

  return null;
}
