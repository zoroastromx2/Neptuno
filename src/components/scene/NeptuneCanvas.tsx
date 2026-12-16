"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import {
  ACESFilmicToneMapping,
  type WebGLRenderer,
} from "three";
import { WebGPURenderer } from "three/webgpu";
import {
  NEPTUNE_AXIAL_TILT_RAD,
  NEPTUNE_GROUP_QUATERNION,
} from "@/math/neptuneConstants";
import { Neptune } from "./Neptune";
import { NeptuneMoonSystem } from "./NeptuneMoonSystem";
import { NeptuneRings } from "./NeptuneRings";
import { Triton } from "./Triton";
import { SunAndStars } from "./SunAndStars";
import { CelestialNavOverlay } from "./CelestialNavOverlay";
import { CameraController } from "./CameraController";
import { Voyager1989Flyby } from "./Voyager1989Flyby";
import { WebGPUPostProcessing } from "./WebGPUPostProcessing";
import { PhotoCapture } from "./PhotoCapture";
import { RenderDiagnosticsProbe } from "./RenderDiagnosticsProbe";
import { SimulationClockDriver } from "./SimulationClockDriver";
import { SolarLight } from "./SolarLight";
import { useSceneSystem } from "./SceneContext";
import { useSimStore } from "@/store/useSimStore";
import { PlanetaryColliders } from "../physics/PlanetaryColliders";
import { RingBouldersPhysics } from "../physics/RingBouldersPhysics";
import { ReconProbePhysics } from "../physics/ReconProbePhysics";
import { PhysicsDiagnosticsProbe } from "../physics/PhysicsDiagnosticsProbe";

export function NeptuneCanvas() {
  const { neptuneGroupRef } = useSceneSystem();
  const cameraMode = useSimStore((state) => state.cameraMode);
  const isPaused = useSimStore((state) => state.isPaused);
  const simRateSecPerSec = useSimStore(
    (state) => state.simRateSecPerSec,
  );
  // Voyager drives the clock from mission progress, so Rapier stays paused there.
  // shortcut: Rapier also pauses above 3,600× or in reverse time so contacts stay
  // stable; analytic rings keep moving while the probe is frozen.
  const physicsPaused =
    isPaused ||
    cameraMode === "VOYAGER_1989" ||
    simRateSecPerSec <= 0 ||
    simRateSecPerSec > 3_600;

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{
        fov: 45,
        near: 0.1,
        far: 6000,
        position: [0, 20, 61],
      }}
      gl={async (props) => {
        const renderer = new WebGPURenderer({
          canvas: props.canvas as HTMLCanvasElement,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.toneMapping = ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        await renderer.init();
        const backend = renderer.backend as unknown as {
          isWebGPUBackend?: boolean;
        };
        console.info(
          `[NEPTUNO] WebGPURenderer initialized · backend: ${
            backend.isWebGPUBackend ? "WebGPU" : "WebGL 2"
          }`,
        );
        return renderer as unknown as WebGLRenderer;
      }}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
      }}
    >
      <color attach="background" args={["#01030a"]} />
      <ambientLight intensity={0.05} color="#8bb8de" />
      <SolarLight />
      <SunAndStars />
      <CelestialNavOverlay />
      <RenderDiagnosticsProbe />
      <SimulationClockDriver />

      <Suspense fallback={null}>
        <group
          ref={neptuneGroupRef}
          rotation={[0, 0, NEPTUNE_AXIAL_TILT_RAD]}
        >
          <Neptune />
          <NeptuneRings />
        </group>
        <Triton />
        <NeptuneMoonSystem />

        <Physics
          gravity={[0, 0, 0]}
          timeStep="vary"
          paused={physicsPaused}
        >
          <PlanetaryColliders />
          <RingBouldersPhysics
            axialTiltQuaternion={NEPTUNE_GROUP_QUATERNION}
          />
          <ReconProbePhysics />
          <PhysicsDiagnosticsProbe />
        </Physics>

        {cameraMode === "VOYAGER_1989" ? (
          <Voyager1989Flyby />
        ) : null}
        <CameraController />
        <WebGPUPostProcessing />
        <PhotoCapture />
      </Suspense>
    </Canvas>
  );
}
