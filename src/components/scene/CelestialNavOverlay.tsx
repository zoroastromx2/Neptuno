"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  type Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { LineBasicNodeMaterial } from "three/webgpu";
import { uniform, vec3 } from "three/tsl";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  BRIGHT_STARS_BY_ID,
  equatorialToEclipticDir,
} from "@/data/brightStarsCatalog";
import {
  CONSTELLATIONS,
  VOYAGER_GUIDE_STARS,
  type GuideStarDef,
} from "@/data/constellationsData";
import { starTrackerTelemetry } from "@/data/starTrackerTelemetry";
import {
  NEPTUNE_GROUP_QUATERNION,
  NEPTUNE_POLAR_RADIUS_WORLD,
  NEPTUNE_RADIUS_WORLD,
} from "@/math/neptuneConstants";
import { liveSunDirection } from "@/math/neptuneSeasons";
import {
  eclipticLonLatToDir,
  galacticLonLatToDir,
} from "@/math/celestialBasis";
import {
  getVoyagerPosition,
  voyagerRuntime,
} from "@/data/voyager1989Mission";
import { createCelestialGridMaterial } from "@/shaders/tsl/createCelestialGridMaterial";
import { createStarReticleMaterial } from "@/shaders/tsl/createStarReticleMaterial";
import { useSimStore } from "@/store/useSimStore";

const SHELL_RATIO = 0.77;
const GRID_SHELL_RATIO = 0.76;
const SIGHTLINE_LENGTH = 45;
const SIGHTLINE_SEGMENTS = 24;
const RAD2DEG = 180 / Math.PI;
const NEPTUNE_INV_QUAT = NEPTUNE_GROUP_QUATERNION.clone().invert();
const FORWARD = new Vector3(0, 0, 1);

interface ReticleRuntime {
  def: GuideStarDef;
  dir: Vector3;
  position: Vector3;
  quaternion: Quaternion;
  materialBundle: ReturnType<typeof createStarReticleMaterial>;
  accent: Vector3;
  occulted: boolean;
  coneAngleDeg: number;
  occultedDamp: number;
  activeDamp: number;
}

interface ConstellationLabel {
  id: string;
  nameEs: string;
  position: Vector3;
}

interface GridLabel {
  id: string;
  label: string;
  position: Vector3;
}

interface GridLabels {
  ecliptic: GridLabel[];
  galactic: GridLabel[];
}

export function CelestialNavOverlay() {
  const camera = useThree(
    (state) => state.camera,
  ) as PerspectiveCamera;
  const shellRadius = camera.far * SHELL_RATIO;
  const showConstellations = useSimStore(
    (state) => state.showConstellations,
  );
  const showGuideStars = useSimStore(
    (state) => state.showGuideStars,
  );
  const voyagerOpticalView = useSimStore(
    (state) => state.voyagerOpticalView,
  );
  const photoMode = useSimStore((state) => state.photoMode);
  const celestialGridMode = useSimStore(
    (state) => state.celestialGridMode,
  );
  const cameraMode = useSimStore((state) => state.cameraMode);
  const canAimGuideStar =
    cameraMode === "ORBIT" || cameraMode === "TRITON";

  const navGroupRef = useRef<Group>(null);
  const constellationGroupRef = useRef<Group>(null);
  const reticleGroupRef = useRef<Group>(null);
  const sightlineGroupRef = useRef<Group>(null);
  const gridMeshRef = useRef<Mesh>(null);
  const telemetryClockRef = useRef(0);
  const gridEclipticOpacityRef = useRef(0);
  const gridGalacticOpacityRef = useRef(0);

  const gridShellRadius = camera.far * GRID_SHELL_RATIO;

  const lineBundle = useMemo(() => {
    const uConstellationOpacity = uniform(0);
    const material = new LineBasicNodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.depthTest = true;
    material.blending = AdditiveBlending;
    material.colorNode = vec3(0.32, 0.68, 0.92);
    material.opacityNode = uConstellationOpacity.mul(0.34);
    return { material, uConstellationOpacity };
  }, []);

  const constellationBundle = useMemo(() => {
    const positions: number[] = [];
    const labels: ConstellationLabel[] = [];
    const dirCache = new Map<string, Vector3>();
    const scratchDir = new Vector3();

    const getDir = (starId: string): Vector3 | null => {
      const cached = dirCache.get(starId);
      if (cached) {
        return cached;
      }
      const star = BRIGHT_STARS_BY_ID.get(starId);
      if (!star) {
        return null;
      }
      const dir = equatorialToEclipticDir(
        star.raHours,
        star.decDeg,
        new Vector3(),
      );
      dirCache.set(starId, dir);
      return dir;
    };

    for (const constellation of CONSTELLATIONS) {
      for (const [fromId, toId] of constellation.edges) {
        const fromDir = getDir(fromId);
        const toDir = getDir(toId);
        if (!fromDir || !toDir) {
          continue;
        }
        scratchDir.copy(fromDir).multiplyScalar(shellRadius);
        positions.push(scratchDir.x, scratchDir.y, scratchDir.z);
        scratchDir.copy(toDir).multiplyScalar(shellRadius);
        positions.push(scratchDir.x, scratchDir.y, scratchDir.z);
      }
      const labelDir = getDir(constellation.labelStarId);
      if (labelDir) {
        labels.push({
          id: constellation.id,
          nameEs: constellation.nameEs,
          position: labelDir.clone().multiplyScalar(shellRadius),
        });
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(positions, 3),
    );
    return { geometry, labels };
  }, [shellRadius]);

  const reticleGeometry = useMemo(() => new PlaneGeometry(1, 1), []);

  const reticles = useMemo<ReticleRuntime[]>(() => {
    const result: ReticleRuntime[] = [];
    for (const def of VOYAGER_GUIDE_STARS) {
      const star = BRIGHT_STARS_BY_ID.get(def.starId);
      if (!star) {
        continue;
      }
      const dir = equatorialToEclipticDir(
        star.raHours,
        star.decDeg,
        new Vector3(),
      );
      const accentColor = new Color(def.accentHex);
      result.push({
        def,
        dir,
        position: dir.clone().multiplyScalar(shellRadius),
        quaternion: new Quaternion().setFromUnitVectors(
          FORWARD,
          dir.clone().negate(),
        ),
        materialBundle: createStarReticleMaterial(def.accentHex),
        accent: new Vector3(
          accentColor.r,
          accentColor.g,
          accentColor.b,
        ),
        occulted: false,
        coneAngleDeg: 0,
        occultedDamp: 0,
        activeDamp: 0,
      });
    }
    return result;
  }, [shellRadius]);

  const sightline = useMemo(() => {
    const positions = new Float32Array(
      SIGHTLINE_SEGMENTS * 2 * 3,
    );
    const geometry = new BufferGeometry();
    const positionAttribute = new BufferAttribute(positions, 3);
    positionAttribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", positionAttribute);
    const uSightlineOpacity = uniform(0);
    const uSightlineColor = uniform(new Vector3(1, 0.6, 0.2));
    const material = new LineBasicNodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.depthTest = true;
    material.blending = AdditiveBlending;
    material.colorNode = uSightlineColor;
    material.opacityNode = uSightlineOpacity.mul(0.42);
    return {
      geometry,
      material,
      positions,
      positionAttribute,
      segments: SIGHTLINE_SEGMENTS,
      uSightlineOpacity,
      uSightlineColor,
    };
  }, []);

  const gridBundle = useMemo(() => {
    const geometry = new SphereGeometry(
      gridShellRadius,
      64,
      32,
    );
    const materialBundle = createCelestialGridMaterial();
    return { geometry, materialBundle };
  }, [gridShellRadius]);

  const gridLabels = useMemo<GridLabels>(() => {
    const ecliptic: GridLabel[] = [];
    const galactic: GridLabel[] = [];
    const scratch = new Vector3();

    for (let lon = 0; lon < 360; lon += 30) {
      eclipticLonLatToDir(lon, 0, scratch);
      ecliptic.push({
        id: `ecliptic-${lon}`,
        label: lon === 0 ? "0° ♈" : `${lon}°`,
        position: scratch
          .clone()
          .multiplyScalar(gridShellRadius),
      });
    }
    eclipticLonLatToDir(0, 90, scratch);
    ecliptic.push({
      id: "ecliptic-pole",
      label: "PNE +90°",
      position: scratch.clone().multiplyScalar(gridShellRadius),
    });

    for (let l = 0; l < 360; l += 30) {
      galacticLonLatToDir(l, 0, scratch);
      galactic.push({
        id: `galactic-${l}`,
        label: l === 0 ? "l=0° CG" : `l=${l}°`,
        position: scratch
          .clone()
          .multiplyScalar(gridShellRadius),
      });
    }
    galacticLonLatToDir(0, 90, scratch);
    galactic.push({
      id: "galactic-pole",
      label: "PNG +90°",
      position: scratch.clone().multiplyScalar(gridShellRadius),
    });

    return { ecliptic, galactic };
  }, [gridShellRadius]);

  const scratch = useMemo(
    () => ({
      origin: new Vector3(),
      localOrigin: new Vector3(),
      localStarDir: new Vector3(),
      sunDir: new Vector3(),
    }),
    [],
  );

  const fovScaleRef = useRef(1);
  const guideOpacityRef = useRef(0);
  const constellationOpacityRef = useRef(0);
  const sightlineOpacityRef = useRef(0);

  useEffect(() => {
    return () => {
      lineBundle.material.dispose();
      constellationBundle.geometry.dispose();
      reticleGeometry.dispose();
      for (const reticle of reticles) {
        reticle.materialBundle.material.dispose();
      }
      gridBundle.geometry.dispose();
      gridBundle.materialBundle.material.dispose();
      sightline.geometry.dispose();
      sightline.material.dispose();
    };
  }, [
    constellationBundle,
    gridBundle,
    lineBundle,
    reticleGeometry,
    reticles,
    sightline,
  ]);

  useFrame((state, delta) => {
    const store = useSimStore.getState();
    const navGroup = navGroupRef.current;
    if (navGroup) {
      navGroup.position.copy(camera.position);
    }

    const eclipticTarget =
      !store.photoMode &&
      (store.celestialGridMode === "ECLIPTIC" ||
        store.celestialGridMode === "BOTH")
        ? 1
        : 0;
    const galacticTarget =
      !store.photoMode &&
      (store.celestialGridMode === "GALACTIC" ||
        store.celestialGridMode === "BOTH")
        ? 1
        : 0;
    const gridDamping = 1 - Math.exp(-delta * 5.5);
    gridEclipticOpacityRef.current +=
      (eclipticTarget - gridEclipticOpacityRef.current) *
      gridDamping;
    gridGalacticOpacityRef.current +=
      (galacticTarget - gridGalacticOpacityRef.current) *
      gridDamping;
    gridBundle.materialBundle.uniforms.uEclipticOpacity.value =
      gridEclipticOpacityRef.current;
    gridBundle.materialBundle.uniforms.uGalacticOpacity.value =
      gridGalacticOpacityRef.current;
    if (gridMeshRef.current) {
      gridMeshRef.current.visible =
        gridEclipticOpacityRef.current > 0.004 ||
        gridGalacticOpacityRef.current > 0.004;
    }

    const constellationTarget =
      store.showConstellations && !store.photoMode ? 1 : 0;
    const constellationDamping = 1 - Math.exp(-delta * 5.5);
    constellationOpacityRef.current +=
      (constellationTarget - constellationOpacityRef.current) *
      constellationDamping;
    lineBundle.uConstellationOpacity.value =
      constellationOpacityRef.current;
    if (constellationGroupRef.current) {
      constellationGroupRef.current.visible =
        constellationOpacityRef.current > 0.004;
    }

    const guideTarget =
      store.showGuideStars && !store.photoMode ? 1 : 0;
    const guideDamping = 1 - Math.exp(-delta * 5.5);
    guideOpacityRef.current +=
      (guideTarget - guideOpacityRef.current) * guideDamping;
    const targetFovScale = Math.max(camera.fov, 1) / 45;
    const fovDamping = 1 - Math.exp(-delta * 10);
    fovScaleRef.current +=
      (targetFovScale - fovScaleRef.current) * fovDamping;
    const phase = state.clock.elapsedTime * 0.22;

    for (const reticle of reticles) {
      reticle.materialBundle.uniforms.uGuideOpacity.value =
        guideOpacityRef.current;
      reticle.materialBundle.uniforms.uFovScale.value =
        fovScaleRef.current;
      reticle.materialBundle.uniforms.uReticlePhase.value = phase;
    }
    if (reticleGroupRef.current) {
      reticleGroupRef.current.visible =
        guideOpacityRef.current > 0.004;
    }

    const voyagerMode = store.cameraMode === "VOYAGER_1989";
    const origin = voyagerMode
      ? getVoyagerPosition(voyagerRuntime.progress, scratch.origin)
      : scratch.origin.copy(camera.position);
    scratch.sunDir
      .copy(liveSunDirection);
    scratch.localOrigin
      .copy(origin)
      .applyQuaternion(NEPTUNE_INV_QUAT);
    scratch.localOrigin.set(
      scratch.localOrigin.x / NEPTUNE_RADIUS_WORLD,
      scratch.localOrigin.y / NEPTUNE_POLAR_RADIUS_WORLD,
      scratch.localOrigin.z / NEPTUNE_RADIUS_WORLD,
    );

    let canopusOcculted = false;
    const occultedDamping = 1 - Math.exp(-delta * 6);
    const activeDamping = 1 - Math.exp(-delta * 8);
    for (const reticle of reticles) {
      scratch.localStarDir
        .copy(reticle.dir)
        .applyQuaternion(NEPTUNE_INV_QUAT);
      scratch.localStarDir.set(
        scratch.localStarDir.x / NEPTUNE_RADIUS_WORLD,
        scratch.localStarDir.y / NEPTUNE_POLAR_RADIUS_WORLD,
        scratch.localStarDir.z / NEPTUNE_RADIUS_WORLD,
      );
      const a = scratch.localStarDir.lengthSq();
      const b = scratch.localOrigin.dot(scratch.localStarDir);
      const c = scratch.localOrigin.lengthSq() - 1;
      const discriminant = b * b - a * c;
      const occulted =
        discriminant > 0 &&
        (-b - Math.sqrt(discriminant)) / a > 0;
      reticle.occulted = occulted;
      reticle.coneAngleDeg =
        Math.acos(
          Math.min(
            1,
            Math.max(-1, reticle.dir.dot(scratch.sunDir)),
          ),
        ) * RAD2DEG;
      reticle.occultedDamp +=
        ((occulted ? 1 : 0) - reticle.occultedDamp) *
        occultedDamping;
      reticle.materialBundle.uniforms.uIsOcculted.value =
        reticle.occultedDamp;
      if (reticle.def.starId === "canopus") {
        canopusOcculted = occulted;
      }
    }

    let activeId = store.selectedGuideStarId ?? "canopus";
    if (voyagerMode) {
      activeId = canopusOcculted ? "sirius" : "canopus";
    }
    for (const reticle of reticles) {
      const targetActive =
        reticle.def.starId === activeId ? 1 : 0;
      reticle.activeDamp +=
        (targetActive - reticle.activeDamp) * activeDamping;
      reticle.materialBundle.uniforms.uIsActiveLock.value =
        reticle.activeDamp;
    }

    const now = performance.now();
    if (now - telemetryClockRef.current >= 250) {
      telemetryClockRef.current = now;
      starTrackerTelemetry.activeStarId = activeId;
      starTrackerTelemetry.updatedAtMs = now;
      for (const reticle of reticles) {
        let entry =
          starTrackerTelemetry.entries[reticle.def.starId];
        if (!entry) {
          entry = { occulted: false, coneAngleDeg: 0 };
          starTrackerTelemetry.entries[reticle.def.starId] =
            entry;
        }
        entry.occulted = reticle.occulted;
        entry.coneAngleDeg = reticle.coneAngleDeg;
      }
    }

    const sightlineTarget =
      voyagerMode &&
      store.showGuideStars &&
      !store.photoMode &&
      !voyagerOpticalView
        ? 1
        : 0;
    const sightlineDamping = 1 - Math.exp(-delta * 5.5);
    sightlineOpacityRef.current +=
      (sightlineTarget - sightlineOpacityRef.current) *
      sightlineDamping;
    sightline.uSightlineOpacity.value = sightlineOpacityRef.current;
    if (sightlineGroupRef.current) {
      sightlineGroupRef.current.visible =
        sightlineOpacityRef.current > 0.004;
    }

    if (sightlineTarget > 0) {
      let activeReticle: ReticleRuntime | null = null;
      for (const reticle of reticles) {
        if (reticle.def.starId === activeId) {
          activeReticle = reticle;
          break;
        }
      }
      if (activeReticle) {
        const positions = sightline.positions;
        for (let index = 0; index < sightline.segments; index += 1) {
          const startT = index / sightline.segments;
          const endT =
            (index + 0.55) / sightline.segments;
          const offset = index * 6;
          positions[offset] =
            origin.x +
            activeReticle.dir.x * SIGHTLINE_LENGTH * startT;
          positions[offset + 1] =
            origin.y +
            activeReticle.dir.y * SIGHTLINE_LENGTH * startT;
          positions[offset + 2] =
            origin.z +
            activeReticle.dir.z * SIGHTLINE_LENGTH * startT;
          positions[offset + 3] =
            origin.x +
            activeReticle.dir.x * SIGHTLINE_LENGTH * endT;
          positions[offset + 4] =
            origin.y +
            activeReticle.dir.y * SIGHTLINE_LENGTH * endT;
          positions[offset + 5] =
            origin.z +
            activeReticle.dir.z * SIGHTLINE_LENGTH * endT;
        }
        sightline.positionAttribute.needsUpdate = true;
        sightline.uSightlineColor.value.copy(
          activeReticle.accent,
        );
      }
    }
  });

  const handleGuideLabel = (def: GuideStarDef) => {
    if (!canAimGuideStar) {
      return;
    }
    useSimStore.getState().lookAtGuideStar(def.starId);
    neptuneAudio.playStarLockCue(def.role === "PRIMARY");
  };

  const showGridLabels = !voyagerOpticalView && !photoMode;
  const eclipticGridActive =
    celestialGridMode === "ECLIPTIC" ||
    celestialGridMode === "BOTH";
  const galacticGridActive =
    celestialGridMode === "GALACTIC" ||
    celestialGridMode === "BOTH";

  return (
    <>
      <group ref={navGroupRef}>
        <mesh
          ref={gridMeshRef}
          geometry={gridBundle.geometry}
          material={gridBundle.materialBundle.material}
          visible={false}
          frustumCulled={false}
          renderOrder={-1}
        />
        {eclipticGridActive && showGridLabels
          ? gridLabels.ecliptic.map((label) => (
              <Html
                key={label.id}
                position={label.position}
                center
                zIndexRange={[3, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span className="celestial-grid-label is-ecliptic">
                  {label.label}
                </span>
              </Html>
            ))
          : null}
        {galacticGridActive && showGridLabels
          ? gridLabels.galactic.map((label) => (
              <Html
                key={label.id}
                position={label.position}
                center
                zIndexRange={[3, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span className="celestial-grid-label is-galactic">
                  {label.label}
                </span>
              </Html>
            ))
          : null}
        <group ref={constellationGroupRef}>
          <lineSegments
            geometry={constellationBundle.geometry}
            material={lineBundle.material}
            frustumCulled={false}
            renderOrder={4}
          />
          {showConstellations && !voyagerOpticalView && !photoMode
            ? constellationBundle.labels.map((label) => (
                <Html
                  key={label.id}
                  position={label.position}
                  center
                  zIndexRange={[3, 0]}
                  style={{ pointerEvents: "none" }}
                >
                  <span className="celestial-constellation-label">
                    {label.nameEs.toUpperCase()}
                  </span>
                </Html>
              ))
            : null}
        </group>

        <group ref={reticleGroupRef}>
          {reticles.map((reticle) => (
            <mesh
              key={reticle.def.starId}
              geometry={reticleGeometry}
              material={reticle.materialBundle.material}
              position={reticle.position}
              quaternion={reticle.quaternion}
              frustumCulled={false}
              renderOrder={5}
            />
          ))}
          {showGuideStars && !photoMode
            ? reticles.map((reticle) => (
                <Html
                  key={`label-${reticle.def.starId}`}
                  position={reticle.position}
                  center
                  zIndexRange={[3, 0]}
                  style={{ pointerEvents: "auto" }}
                >
                  <button
                    type="button"
                    disabled={!canAimGuideStar}
                    className={`celestial-guide-label ${
                      voyagerOpticalView ? "is-optical" : ""
                    }`}
                    style={{
                      color: reticle.def.accentHex,
                      borderColor: `${reticle.def.accentHex}88`,
                    }}
                    onClick={() => handleGuideLabel(reticle.def)}
                  >
                    {voyagerOpticalView
                      ? reticle.def.nameEs.toUpperCase()
                      : `${reticle.def.nameEs.toUpperCase()} · ${
                          reticle.def.role === "PRIMARY"
                            ? "AACS ROLL"
                            : reticle.def.role === "SECONDARY"
                              ? "SEC"
                              : "RESP"
                        }`}
                  </button>
                </Html>
              ))
            : null}
        </group>
      </group>

      <group ref={sightlineGroupRef}>
        <lineSegments
          geometry={sightline.geometry}
          material={sightline.material}
          frustumCulled={false}
          renderOrder={6}
        />
      </group>
    </>
  );
}
