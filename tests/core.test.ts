import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Group, Vector3 } from "three";
import { NeptuneAudioEngine } from "@/audio/NeptuneAudioEngine";
import { getMoonById } from "@/data/neptuneMoonsCatalog";
import {
  computeMoonPosition3D,
  solveEccentricAnomaly,
} from "@/math/keplerSolver";
import {
  ADAMS_RING_RADIUS_WORLD,
  KM_PER_UNIT,
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_MU_KM3_S2,
  NEPTUNE_MU_WORLD,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
  PROBE_MU_WORLD,
  PROBE_TIME_SCALE,
  TRITON_SEMI_MAJOR_AXIS_WORLD,
  computeMagneticFluxAtProbe,
  computeTritonPosition3D,
  getNeptuneSurfaceRadius,
  getProbeMuWorld,
} from "@/math/neptuneConstants";
import {
  EQUINOX_2046_DAYS,
  NEPTUNE_ORBITAL_DAYS,
  SOUTHERN_SOLSTICE_2005_DAYS,
  computeSubSolarLatitudeDeg,
  getNeptuneSeasonLabelEs,
} from "@/math/neptuneSeasons";
import {
  ADAMS_ORBIT_PERIOD_DAYS,
  computeArcPhaseRad,
  resonanceClock,
  updateResonanceClock,
  wrapAngle,
} from "@/math/resonanceClock";
import {
  J2000_EPOCH_MS,
  MS_PER_DAY,
  SIM_RATE_PRESETS,
  formatSimRateLabel,
  setSimClockEpoch,
  simClock,
  syncInitialSimClock,
} from "@/math/simClock";
import { findTritonEvent } from "@/math/tritonEventFinder";
import {
  advanceVoyagerProgress,
  shouldSyncVoyagerProgress,
  voyagerRuntime,
} from "@/data/voyager1989Mission";
import { useSimStore } from "@/store/useSimStore";

async function getFreePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port =
        typeof address === "object" && address ? address.port : 0;
      probe.close((error) => {
        if (error) reject(error);
        else resolvePort(port);
      });
    });
  });
}

async function waitForServer(url: string): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.status > 0) return;
    } catch {
      // The child server is still starting.
    }
    await new Promise((resolveDelay) =>
      setTimeout(resolveDelay, 50),
    );
  }
  throw new Error("Preview server did not start");
}

function resetStore(): void {
  const store = useSimStore.getState();
  store.setPaused(false);
  store.setCameraMode("ORBIT");
  store.jumpToEpochMs(J2000_EPOCH_MS);
  store.setSimRate(1);
  store.setVoyagerProgress(0.08);
  store.setVoyagerPlaying(true);
  store.setActiveMilestoneId("approach");
}

test("Kepler solver converges for the most eccentric catalog moon", () => {
  const nereid = getMoonById("nereid");
  assert.ok(nereid);
  if (!nereid) return;

  for (const meanAnomaly of [-3, -0.5, 0, 1.2, 3]) {
    const eccentricAnomaly = solveEccentricAnomaly(
      meanAnomaly,
      nereid.eccentricity,
    );
    const residual: number =
      eccentricAnomaly -
      nereid.eccentricity * Math.sin(eccentricAnomaly) -
      wrapAngle(meanAnomaly);
    assert.ok(Math.abs(residual) < 1e-6, `residual ${residual}`);
  }

  const position = computeMoonPosition3D(
    nereid,
    12.5,
    new Vector3(),
  );
  assert.ok(Number.isFinite(position.length()) && position.length() > 0);
});

test("Neptune seasons match the 2005 solstice and 2046 equinox", () => {
  const solsticeLatitude = computeSubSolarLatitudeDeg(
    SOUTHERN_SOLSTICE_2005_DAYS,
  );
  assert.ok(
    solsticeLatitude < -27.5 && solsticeLatitude > -28.5,
    `solstice latitude ${solsticeLatitude}`,
  );
  assert.equal(
    getNeptuneSeasonLabelEs(SOUTHERN_SOLSTICE_2005_DAYS),
    "Verano Austral",
  );

  const equinoxLatitude = computeSubSolarLatitudeDeg(EQUINOX_2046_DAYS);
  assert.ok(
    Math.abs(equinoxLatitude) < 0.05,
    `equinox latitude ${equinoxLatitude}`,
  );
  assert.equal(
    getNeptuneSeasonLabelEs(EQUINOX_2046_DAYS),
    "Equinoccio Otoño Sur",
  );
});

test("Triton uses its real orbital radius and transit duration", () => {
  for (const day of [-3781.118, 0, 16990]) {
    const position = computeTritonPosition3D(day, new Vector3());
    assert.ok(
      Math.abs(position.length() - TRITON_SEMI_MAJOR_AXIS_WORLD) <
        1e-6,
    );
  }

  const nodeDay =
    EQUINOX_2046_DAYS + (42 / 360) * NEPTUNE_ORBITAL_DAYS;
  const transit = findTritonEvent(nodeDay, "TRANSIT_SHADOW", 1);
  assert.ok(transit);
  if (!transit) return;
  assert.ok(
    transit.durationMinutes > 120 && transit.durationMinutes < 240,
    `duration ${transit.durationMinutes} min`,
  );
  assert.ok(
    transit.startEpochMs < transit.midEpochMs &&
      transit.midEpochMs < transit.endEpochMs,
  );
});

test("Triton event search finds events beyond the one-year horizon", () => {
  const forward = findTritonEvent(0, "TRANSIT_SHADOW", 1);
  assert.ok(forward);
  if (!forward) return;
  assert.ok(forward.midEpochMs > J2000_EPOCH_MS + 365 * MS_PER_DAY);

  const backward = findTritonEvent(0, "TRANSIT_SHADOW", -1);
  assert.ok(backward);
  if (!backward) return;
  assert.ok(backward.midEpochMs < J2000_EPOCH_MS - 365 * MS_PER_DAY);
});

test("Neptune surface radius matches its oblate spheroid", () => {
  const northAxis = new Vector3(0, 1, 0).applyQuaternion(
    NEPTUNE_GROUP_QUATERNION,
  );
  const equator = new Vector3(0, 0, 1);
  assert.ok(
    Math.abs(
      getNeptuneSurfaceRadius(northAxis) -
        NEPTUNE_POLAR_RADIUS_WORLD,
    ) < 1e-9,
  );
  assert.ok(
    Math.abs(
      getNeptuneSurfaceRadius(equator) - NEPTUNE_RADIUS_WORLD,
    ) < 1e-9,
  );
  const diagonal = getNeptuneSurfaceRadius(new Vector3(1, 1, 0));
  assert.ok(
    diagonal > NEPTUNE_POLAR_RADIUS_WORLD &&
      diagonal < NEPTUNE_RADIUS_WORLD,
  );
});

test("Pilot probe speed matches its declared simulation time scale", () => {
  const radiusWorld = ADAMS_RING_RADIUS_WORLD + 2.0;
  const worldSpeed = Math.sqrt(PROBE_MU_WORLD / radiusWorld);
  const displayedSpeedKms =
    worldSpeed * (KM_PER_UNIT / PROBE_TIME_SCALE);
  const physicalSpeedKms = Math.sqrt(
    NEPTUNE_MU_KM3_S2 / (radiusWorld * KM_PER_UNIT),
  );
  assert.ok(
    Math.abs(displayedSpeedKms - physicalSpeedKms) < 1e-9,
    `${displayedSpeedKms} vs ${physicalSpeedKms}`,
  );
});

test("Probe physics and display scale with the active simulation rate", () => {
  const radiusWorld = ADAMS_RING_RADIUS_WORLD + 2.0;
  const liveSpeed = Math.sqrt(getProbeMuWorld(1) / radiusWorld);
  const liveSpeedKms = liveSpeed * KM_PER_UNIT;

  for (const rate of [1, 60, 300, PROBE_TIME_SCALE, 3_600]) {
    const speed = Math.sqrt(getProbeMuWorld(rate) / radiusWorld);
    assert.ok(
      Math.abs(speed / liveSpeed - rate) < 1e-9,
      `speed ratio at ${rate}`,
    );
    assert.ok(
      Math.abs(speed * (KM_PER_UNIT / rate) - liveSpeedKms) < 1e-9,
      `displayed speed at ${rate}`,
    );
  }
  assert.equal(getProbeMuWorld(1), NEPTUNE_MU_WORLD);
  assert.equal(getProbeMuWorld(PROBE_TIME_SCALE), PROBE_MU_WORLD);
});

test("Adams arc phase wraps and repeats with its orbital period", () => {
  const phase = computeArcPhaseRad(1234.5);
  assert.ok(phase >= -Math.PI && phase <= Math.PI);
  const nextPeriod = computeArcPhaseRad(
    1234.5 + ADAMS_ORBIT_PERIOD_DAYS,
  );
  assert.ok(Math.abs(wrapAngle(nextPeriod - phase)) < 1e-9);
  assert.ok(
    Math.abs(
      computeArcPhaseRad(ADAMS_ORBIT_PERIOD_DAYS / 4) - Math.PI / 2,
    ) < 1e-9,
  );

  updateResonanceClock(1234.5);
  assert.ok(Math.abs(resonanceClock.arcPhaseRad - phase) < 1e-12);
});

test("Event time rates share labels in the preset table", () => {
  const eventRates = [
    [180, "3 min/s"],
    [300, "5 min/s"],
    [1_800, "30 min/s"],
    [3_600, "1 h/s"],
  ] as const;
  for (const [rate, label] of eventRates) {
    assert.ok(
      SIM_RATE_PRESETS.some(
        (preset) => preset.value === rate && preset.label === label,
      ),
    );
    assert.equal(formatSimRateLabel(rate), label);
  }
});

test("Triton event buttons return distinct next and previous events", () => {
  const nodeDay =
    EQUINOX_2046_DAYS + (42 / 360) * NEPTUNE_ORBITAL_DAYS;
  resetStore();
  const store = () => useSimStore.getState();
  store().jumpToEpochMs(J2000_EPOCH_MS + nodeDay * MS_PER_DAY);

  store().searchAndJumpTritonEvent("TRANSIT_SHADOW", 1);
  const first = store().lastFoundTritonEvent;
  assert.ok(first);
  if (!first) return;

  store().searchAndJumpTritonEvent("TRANSIT_SHADOW", 1);
  const second = store().lastFoundTritonEvent;
  assert.ok(second && second.midEpochMs > first.midEpochMs);
  if (!second) return;

  store().searchAndJumpTritonEvent("TRANSIT_SHADOW", -1);
  const back = store().lastFoundTritonEvent;
  assert.ok(back && back.midEpochMs < second.midEpochMs);
  if (!back) return;
  assert.ok(Math.abs(back.midEpochMs - first.midEpochMs) < 1000);
});

test("Date jump exits Voyager mode instead of being overwritten", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().setCameraMode("VOYAGER_1989");
  const target = Date.UTC(2046, 6, 8, 15, 13, 0);
  store().jumpToEpochMs(target);
  assert.equal(store().cameraMode, "ORBIT");
  assert.equal(store().voyagerOpticalView, false);
  assert.equal(simClock.epochMs, target);
});

test("Clock startup only applies before an explicit time jump", () => {
  setSimClockEpoch(J2000_EPOCH_MS);
  syncInitialSimClock(1, J2000_EPOCH_MS + 5_000);
  assert.equal(simClock.epochMs, J2000_EPOCH_MS);
  syncInitialSimClock(0, J2000_EPOCH_MS + 5_000);
  assert.equal(simClock.epochMs, J2000_EPOCH_MS + 5_000);
  setSimClockEpoch(J2000_EPOCH_MS);
});

test("Ephemeris selection clears after LIVE or rate changes", () => {
  resetStore();
  const store = () => useSimStore.getState();

  store().jumpToEphemerisEvent("jwst_2022");
  assert.equal(store().activeEphemerisId, "jwst_2022");
  store().setSimRate(60);
  assert.equal(store().activeEphemerisId, null);

  store().jumpToEphemerisEvent("jwst_2022");
  store().stepSimRate(1);
  assert.equal(store().activeEphemerisId, null);

  store().jumpToEphemerisEvent("jwst_2022");
  store().syncToLiveRealTime();
  assert.equal(store().activeEphemerisId, null);
});

test("Ephemeris selection clears when entering or leaving Voyager", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().jumpToEphemerisEvent("jwst_2022");
  assert.equal(store().activeEphemerisId, "jwst_2022");
  store().toggleEventsPanel();
  assert.equal(store().eventsPanelOpen, true);
  store().setCameraMode("VOYAGER_1989");
  assert.equal(store().activeEphemerisId, null);
  assert.equal(store().eventsPanelOpen, false);

  useSimStore.setState({ activeEphemerisId: "voyager2_1989" });
  store().setCameraMode("ORBIT");
  assert.equal(store().activeEphemerisId, null);
});

test("Voyager store sync is throttled while playing", () => {
  assert.equal(
    shouldSyncVoyagerProgress(0.1, 0.09, 0.05, 0, true),
    false,
  );
  assert.equal(
    shouldSyncVoyagerProgress(0.1, 0.09, 0.1, 0, true),
    true,
  );
  assert.equal(
    shouldSyncVoyagerProgress(0.1, 0.09, 0.01, 0, false),
    true,
  );
  assert.equal(
    shouldSyncVoyagerProgress(1, 0.99, 0.01, 0, true),
    true,
  );
});

test("Voyager playback clamps large frame deltas", () => {
  const normal = advanceVoyagerProgress(0.1, 0.028, 0.016);
  assert.ok(Math.abs(normal - (0.1 + 0.028 * 0.016)) < 1e-12);
  const resumedTab = advanceVoyagerProgress(0.1, 0.028, 30);
  assert.ok(
    Math.abs(resumedTab - (0.1 + 0.028 * 0.1)) < 1e-12,
  );
  assert.ok(
    Math.abs(
      advanceVoyagerProgress(0.99, 0.084, 10) -
        (0.99 + 0.084 * 0.1),
    ) < 1e-12,
  );
  assert.equal(advanceVoyagerProgress(0.995, 0.084, 0.1), 1);
});

test("Guide-star aiming clears focus and is ignored in Voyager", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().setCameraMode("TRITON");
  store().lookAtGuideStar("canopus");
  assert.equal(store().cameraMode, "ORBIT");
  assert.equal(store().selectedMoonId, null);
  assert.equal(store().selectedGuideStarId, "canopus");
  assert.notEqual(store().starLookTargetDir, null);

  store().clearStarLookTarget();
  assert.equal(store().starLookTargetDir, null);
  store().setCameraMode("VOYAGER_1989");
  store().lookAtGuideStar("canopus");
  assert.equal(store().starLookTargetDir, null);
});

test("Date jump clears guide-star lock", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().lookAtGuideStar("canopus");
  assert.notEqual(store().starLookTargetDir, null);
  store().jumpToEpochMs(J2000_EPOCH_MS + MS_PER_DAY);
  assert.equal(store().starLookTargetDir, null);
});

test("Disabling audio before init resolves keeps the gain off", async () => {
  const engine = new NeptuneAudioEngine();
  let resolveInit = () => {};
  engine.init = () =>
    new Promise<void>((resolve) => {
      resolveInit = () => resolve();
    });
  const targets: number[] = [];
  Object.assign(engine as unknown as Record<string, unknown>, {
    ctx: { currentTime: 0 },
    masterGain: {
      gain: {
        cancelScheduledValues: () => undefined,
        setTargetAtTime: (target: number) => {
          targets.push(target);
        },
      },
    },
  });

  const enabling = engine.setEnabled(true);
  const disabling = engine.setEnabled(false);
  resolveInit();
  await Promise.all([enabling, disabling]);
  assert.equal(targets[targets.length - 1], 0.0001);
});

test("Audio magnetic flux decreases with distance", () => {
  const group = new Group();
  const near = computeMagneticFluxAtProbe(
    new Vector3(0, 0, 20),
    group,
    NEPTUNE_RADIUS_WORLD,
  );
  const far = computeMagneticFluxAtProbe(
    new Vector3(0, 0, 80),
    group,
    NEPTUNE_RADIUS_WORLD,
  );
  assert.ok(near > far);
  assert.ok(near >= 0 && near <= 1);
  assert.ok(far >= 0 && far <= 1);
});

test("Static preview server serves out and basePath routes", async () => {
  const fixture = mkdtempSync(join(tmpdir(), "neptuno-preview-"));
  mkdirSync(join(fixture, "out", "_next"), { recursive: true });
  mkdirSync(join(fixture, "out", "models"), { recursive: true });
  writeFileSync(
    join(fixture, "out", "index.html"),
    "<!doctype html><h1>Neptuno</h1>",
  );
  writeFileSync(
    join(fixture, "out", "_next", "app.js"),
    "export {};",
  );
  writeFileSync(
    join(fixture, "out", "models", "tiny.glb"),
    Buffer.from([0, 1, 2, 3]),
  );

  const port = await getFreePort();
  const serverScript = resolve(
    process.cwd(),
    "scripts",
    "serve-out.mjs",
  );
  const child = spawn(process.execPath, [serverScript], {
    cwd: fixture,
    env: {
      ...process.env,
      PORT: String(port),
      NEXT_PUBLIC_BASE_PATH: "/Neptuno",
    },
    stdio: "ignore",
  });

  try {
    await waitForServer(`http://localhost:${port}/Neptuno/`);
    const unprefixed = await fetch(`http://localhost:${port}/`);
    assert.equal(unprefixed.status, 404);
    const page = await fetch(`http://localhost:${port}/Neptuno/`);
    assert.equal(page.status, 200);
    assert.match(
      page.headers.get("content-type") ?? "",
      /text\/html/,
    );
    assert.match(await page.text(), /Neptuno/);

    const asset = await fetch(
      `http://localhost:${port}/Neptuno/_next/app.js`,
    );
    assert.equal(asset.status, 200);
    assert.match(
      asset.headers.get("content-type") ?? "",
      /javascript/,
    );

    const model = await fetch(
      `http://localhost:${port}/Neptuno/models/tiny.glb`,
    );
    assert.equal(model.status, 200);
    assert.equal(
      model.headers.get("content-type"),
      "model/gltf-binary",
    );
  } finally {
    await new Promise<void>((resolveExit) => {
      if (child.exitCode !== null) {
        resolveExit();
        return;
      }
      child.once("exit", () => resolveExit());
      child.kill();
    });
    rmSync(fixture, { recursive: true, force: true });
  }
});

test("Voyager shortcut opens at periapsis, paused", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().jumpToEphemerisEvent("voyager2_1989");
  store().setCameraMode("VOYAGER_1989");
  store().jumpToMilestone("periapsis");
  assert.equal(store().voyagerProgress, 0.48);
  assert.equal(store().activeMilestoneId, "periapsis");
  assert.equal(store().voyagerPlaying, false);
  assert.equal(voyagerRuntime.progress, 0.48);
});

test("Voyager play restarts from the start after reaching the end", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().setVoyagerProgress(1);
  store().setActiveMilestoneId("triton_flyby");
  store().setVoyagerPlaying(true);
  assert.equal(store().voyagerProgress, 0);
  assert.equal(voyagerRuntime.progress, 0);
  assert.equal(store().voyagerPlaying, true);
  assert.equal(store().activeMilestoneId, "approach");

  store().setVoyagerProgress(0.5);
  store().setVoyagerPlaying(false);
  assert.equal(store().voyagerProgress, 0.5);
  assert.equal(store().voyagerPlaying, false);
});

test("Voyager seek actions keep runtime and store in sync", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().setCameraMode("VOYAGER_1989");
  assert.equal(voyagerRuntime.progress, 0.08);
  store().jumpToMilestone("periapsis");
  assert.equal(store().voyagerProgress, 0.48);
  assert.equal(voyagerRuntime.progress, 0.48);
  store().setVoyagerProgress(0.6);
  assert.equal(store().voyagerProgress, 0.6);
  assert.equal(voyagerRuntime.progress, 0.6);
});

test("Pilot mode locks time rate and Voyager entry clears pause", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().setPaused(true);
  store().setCameraMode("VOYAGER_1989");
  assert.equal(store().isPaused, false);

  store().setCameraMode("PILOT_PROBE");
  assert.equal(store().simRateSecPerSec, PROBE_TIME_SCALE);
  store().setSimRate(86_400);
  store().stepSimRate(1);
  store().syncToLiveRealTime();
  assert.equal(store().simRateSecPerSec, PROBE_TIME_SCALE);
  assert.equal(store().isLiveRealTime, false);
});

test("Leaving pilot mode restores the pre-pilot time state", () => {
  resetStore();
  const store = () => useSimStore.getState();
  store().syncToLiveRealTime();
  store().setCameraMode("PILOT_PROBE");
  store().setCameraMode("ORBIT");
  assert.equal(store().simRateSecPerSec, 1);
  assert.equal(store().isLiveRealTime, true);

  store().setSimRate(300);
  store().setCameraMode("PILOT_PROBE");
  store().setCameraMode("TRITON");
  assert.equal(store().simRateSecPerSec, 300);
  assert.equal(store().isLiveRealTime, false);
});
