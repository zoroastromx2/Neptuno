"use client";

import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { getVoyagerMissionMinutes } from "@/data/voyager1989Mission";
import { updateResonanceClock } from "@/math/resonanceClock";
import {
  computeNeptuneSunDirection,
  liveSunDirection,
} from "@/math/neptuneSeasons";
import {
  MS_PER_DAY,
  VOYAGER_FLYBY_START_EPOCH_MS,
  setSimClockEpoch,
  simClock,
} from "@/math/simClock";
import { uSimShaderTime } from "@/shaders/tsl/simTimeUniform";
import { useSimStore } from "@/store/useSimStore";

const VOYAGER_MISSION_MINUTES = 630;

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
  useEffect(() => {
    setSimClockEpoch(Date.now());
    uSimShaderTime.value = simClock.shaderTimeSec;
  }, []);

  useFrame((_, delta) => {
    const state = useSimStore.getState();
    const dt = Math.min(delta, 0.1);
    const previousEpochMs = simClock.epochMs;

    if (state.cameraMode === "VOYAGER_1989") {
      const missionMinutes = getVoyagerMissionMinutes(
        state.voyagerProgress,
      );
      const epochMs =
        VOYAGER_FLYBY_START_EPOCH_MS + missionMinutes * 60_000;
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
  }, -10);

  return null;
}
