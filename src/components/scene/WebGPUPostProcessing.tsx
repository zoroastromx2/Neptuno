"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { RenderPipeline, type Renderer } from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";

export function WebGPUPostProcessing() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  const postProcessing = useMemo(() => {
    const renderer = gl as unknown as Renderer;
    const pipeline = new RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const scenePassColor = scenePass.getTextureNode("output");
    const bloomPass = bloom(scenePassColor, 0.7, 0.38, 0.86);
    pipeline.outputNode = scenePassColor.add(bloomPass);
    return { pipeline, scenePass, bloomPass };
  }, [camera, gl, scene]);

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
