"use client";

import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  getVoyagerEpochMs,
  getVoyagerPosition,
  voyagerRuntime,
} from "@/data/voyager1989Mission";
import {
  NEPTUNE_RADIUS_WORLD,
  computeMagneticFluxAtProbe,
} from "@/math/neptuneConstants";
import { updateResonanceClock } from "@/math/resonanceClock";
import {
  computeNeptuneSunDirection,
  liveSunDirection,
} from "@/math/neptuneSeasons";
import {
  MS_PER_DAY,
  setSimClockEpoch,
  simClock,
} from "@/math/simClock";
import { uSimShaderTime } from "@/shaders/tsl/simTimeUniform";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const VOYAGER_MISSION_MINUTES = 630;
const AUDIO_MIN_RADIUS = NEPTUNE_RADIUS_WORLD * 1.03;
const AUDIO_RADIUS_SPAN = NEPTUNE_RADIUS_WORLD * 1.8;
const _audioPosition = new Vector3();

function dampedShaderRate(rateSecPerSec: number): number {
  if (rateSecPerSec === 0) {
    return 0;
  }
  return (
    Math.sign(rateSecPerSec) *
    Math.min(
      Math.log10(1 + Math.abs(rateSecPerSec)) * 1.4 + 0.5,
      10,
    )
  );
}

export function SimulationClockDriver() {
  const camera = useThree((state) => state.camera);
  const { neptuneGroupRef, probeBodyRef } = useSceneSystem();

  useEffect(() => {
    setSimClockEpoch(Date.now());
    uSimShaderTime.value = simClock.shaderTimeSec;
  }, []);

  useFrame((_, delta) => {
    const state = useSimStore.getState();
    const dt = Math.min(delta, 0.1);
    const previousEpochMs = simClock.epochMs;

    if (state.cameraMode === "VOYAGER_1989") {
      const epochMs = getVoyagerEpochMs(voyagerRuntime.progress);
      setSimClockEpoch(epochMs);
      simClock.lastDeltaSimDays =
        (epochMs - previousEpochMs) / MS_PER_DAY;

      if (!state.isPaused && state.voyagerPlaying) {
        const effectiveRate =
          VOYAGER_MISSION_MINUTES * 60 * state.voyagerSpeed;
        simClock.shaderTimeSec +=
          dampedShaderRate(effectiveRate) * dt;
      }
    } else if (state.isPaused) {
      simClock.lastDeltaSimDays = 0;
    } else if (state.isLiveRealTime) {
      const now = Date.now();
      simClock.lastDeltaSimDays = (now - previousEpochMs) / MS_PER_DAY;
      setSimClockEpoch(now);
      simClock.shaderTimeSec += dampedShaderRate(1) * dt;
    } else {
      const deltaSimDays =
        (dt * state.simRateSecPerSec) / (MS_PER_DAY / 1000);
      setSimClockEpoch(previousEpochMs + deltaSimDays * MS_PER_DAY);
      simClock.lastDeltaSimDays = deltaSimDays;
      simClock.shaderTimeSec +=
        dampedShaderRate(state.simRateSecPerSec) * dt;
    }

    updateResonanceClock(simClock.daysSinceJ2000);
    computeNeptuneSunDirection(
      simClock.daysSinceJ2000,
      liveSunDirection,
    );
    uSimShaderTime.value = simClock.shaderTimeSec;

    if (state.cameraMode === "VOYAGER_1989") {
      getVoyagerPosition(voyagerRuntime.progress, _audioPosition);
    } else if (state.cameraMode === "PILOT_PROBE") {
      const probeBody = probeBodyRef.current;
      if (probeBody) {
        const translation = probeBody.translation();
        _audioPosition.set(
          translation.x,
          translation.y,
          translation.z,
        );
      } else {
        _audioPosition.copy(camera.position);
      }
    } else {
      _audioPosition.copy(camera.position);
    }

    const distance = _audioPosition.length();
    const altitudeNorm = Math.max(
      0,
      Math.min(1, (distance - AUDIO_MIN_RADIUS) / AUDIO_RADIUS_SPAN),
    );
    let magneticFlux = 0;
    const neptuneGroup = neptuneGroupRef.current;
    if (neptuneGroup) {
      neptuneGroup.updateWorldMatrix(true, false);
      magneticFlux = computeMagneticFluxAtProbe(
        _audioPosition,
        neptuneGroup,
        NEPTUNE_RADIUS_WORLD,
      );
    }
    neptuneAudio.updateEnvironment(altitudeNorm, magneticFlux);
  }, -10);

  return null;
}
