"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector2 } from "three";
import { RenderPipeline, type Renderer } from "three/webgpu";
import { pass, uniform } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { applyVoyagerVidicon } from "@/shaders/tsl/voyagerVidiconNode";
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
    pipeline.outputNode = applyVoyagerVidicon(
      scenePassColor.add(bloomPass),
      uVidiconEnabled,
      uResolution,
    );
    return { pipeline, scenePass, bloomPass };
  }, [camera, gl, scene, uResolution, uVidiconEnabled]);

  useEffect(() => {
    return () => {
      postProcessing.bloomPass.dispose();
      postProcessing.scenePass.dispose();
      postProcessing.pipeline.dispose();
    };
  }, [postProcessing]);

  useFrame(() => {
    postProcessing.pipeline.render();
  }, 1);

  return null;
}
