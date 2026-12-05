"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Html } from "@react-three/drei";
import {
  useFrame,
  type ThreeEvent,
} from "@react-three/fiber";
import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type Material,
} from "three";
import { LineBasicNodeMaterial } from "three/webgpu";
import { vec3 } from "three/tsl";
import { neptuneAudio } from "@/audio/NeptuneAudioEngine";
import {
  MINOR_NEPTUNE_MOONS,
  getMoonOrbitTone,
  getMoonVisualRadiusWorld,
  type MoonDef,
  type MoonOrbitTone,
} from "@/data/neptuneMoonsCatalog";
import {
  computeMoonPosition3D,
  sampleMoonOrbitPoints,
} from "@/math/keplerSolver";
import { NEPTUNE_GROUP_QUATERNION } from "@/math/neptuneConstants";
import { createMinorMoonMaterial } from "@/shaders/tsl/createMinorMoonMaterial";
import { useSimStore } from "@/store/useSimStore";
import { useSceneSystem } from "./SceneContext";

const TWO_PI = Math.PI * 2;
const INNER_DAYS_PER_SECOND = 0.045;
const OUTER_DAYS_PER_SECOND = 0.35;
const ORBIT_COLORS: Record<MoonOrbitTone, string> = {
  inner: "#38bdf8",
  prograde: "#f59e0b",
  retrograde: "#c084fc",
};
const ORBIT_OPACITY: Record<MoonOrbitTone, number> = {
  inner: 0.28,
  prograde: 0.26,
  retrograde: 0.26,
};

function createPotatoGeometry(): IcosahedronGeometry {
  const geometry = new IcosahedronGeometry(1, 2);
  const position = geometry.getAttribute("position");
  const direction = new Vector3();

  for (let index = 0; index < position.count; index += 1) {
    direction.fromBufferAttribute(position, index).normalize();
    const ridge =
      Math.sin(
        direction.x * 5.3 +
          direction.y * 2.7 +
          direction.z * 3.9,
      ) * 0.5 + 0.5;
    const lobe =
      Math.sin(
        direction.x * 2.1 -
          direction.z * 4.3 +
          direction.y * 1.7,
      ) * 0.5 + 0.5;
    const grain = Math.sin(
      direction.y * 13.0 + direction.x * 11.0,
    );
    const radius =
      1 + (ridge - 0.5) * 0.2 + (lobe - 0.5) * 0.12 + grain * 0.035;
    position.setXYZ(
      index,
      direction.x * radius,
      direction.y * radius,
      direction.z * radius,
    );
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

interface OrbitLine {
  moon: MoonDef;
  geometry: BufferGeometry;
  material: LineBasicNodeMaterial;
  baseOpacity: number;
}

export function NeptuneMoonSystem() {
  const meshRef = useRef<InstancedMesh>(null);
  const labelRefs = useRef<Array<Group | null>>([]);
  const tritonLabelRef = useRef<Group>(null);
  const innerDaysRef = useRef(0);
  const outerDaysRef = useRef(0);
  const timeScale = useSimStore((state) => state.timeScale);
  const outerMoonSpeedMultiplier = useSimStore(
    (state) => state.outerMoonSpeedMultiplier,
  );
  const showInnerMoons = useSimStore((state) => state.showInnerMoons);
  const showOuterMoons = useSimStore((state) => state.showOuterMoons);
  const showMoonOrbits = useSimStore((state) => state.showMoonOrbits);
  const showMoonLabels = useSimStore((state) => state.showMoonLabels);
  const selectedMoonId = useSimStore((state) => state.selectedMoonId);
  const voyagerOpticalView = useSimStore(
    (state) => state.voyagerOpticalView,
  );
  const selectMoon = useSimStore((state) => state.selectMoon);
  const { moonPositions, tritonPosition } = useSceneSystem();

  const geometry = useMemo(createPotatoGeometry, []);
  const { material } = useMemo(() => createMinorMoonMaterial(), []);
  const instancedArgs = useMemo<[BufferGeometry, Material, number]>(
    () => [geometry, material, MINOR_NEPTUNE_MOONS.length],
    [geometry, material],
  );
  const moonScales = useMemo(
    () => MINOR_NEPTUNE_MOONS.map(getMoonVisualRadiusWorld),
    [],
  );
  const scaleFactors = useMemo(
    () =>
      MINOR_NEPTUNE_MOONS.map((_, index) => {
        const phase = index * 1.73;
        return new Vector3(
          1 + Math.sin(phase) * 0.11,
          0.9 + Math.cos(phase * 1.3) * 0.08,
          1 + Math.cos(phase * 0.8) * 0.1,
        );
      }),
    [],
  );
  const orientations = useMemo(
    () =>
      MINOR_NEPTUNE_MOONS.map((_, index) => {
        const axis = new Vector3(
          0.25 + Math.sin(index * 1.7) * 0.35,
          1,
          0.2 + Math.cos(index * 1.1) * 0.3,
        ).normalize();
        return new Quaternion().setFromAxisAngle(
          axis,
          (index * 2.4 + 0.35) % TWO_PI,
        );
      }),
    [],
  );
  const scratch = useMemo(
    () => ({
      matrix: new Matrix4(),
      scale: new Vector3(),
    }),
    [],
  );

  const orbitLines = useMemo<OrbitLine[]>(() => {
    return MINOR_NEPTUNE_MOONS.map((moon) => {
      const tone = getMoonOrbitTone(moon);
      const color = new Color(ORBIT_COLORS[tone]);
      const orbitMaterial = new LineBasicNodeMaterial();
      orbitMaterial.transparent = true;
      orbitMaterial.depthWrite = false;
      orbitMaterial.opacity = ORBIT_OPACITY[tone];
      orbitMaterial.colorNode = vec3(color.r, color.g, color.b).mul(1.08);
      const orbitPoints = sampleMoonOrbitPoints(
        moon,
        128,
        moon.category === "regular"
          ? NEPTUNE_GROUP_QUATERNION
          : undefined,
      );
      const segmentPoints: Vector3[] = [];
      for (let index = 0; index < orbitPoints.length; index += 1) {
        segmentPoints.push(
          orbitPoints[index],
          orbitPoints[(index + 1) % orbitPoints.length],
        );
      }
      const orbitGeometry = new BufferGeometry().setFromPoints(
        segmentPoints,
      );
      return {
        moon,
        geometry: orbitGeometry,
        material: orbitMaterial,
        baseOpacity: ORBIT_OPACITY[tone],
      };
    });
  }, []);

  const innerOrbits = useMemo(
    () => orbitLines.filter((line) => line.moon.category === "regular"),
    [orbitLines],
  );
  const outerOrbits = useMemo(
    () => orbitLines.filter((line) => line.moon.category === "irregular"),
    [orbitLines],
  );

  const updateSystem = useCallback(
    (innerDays: number, outerDays: number) => {
      const mesh = meshRef.current;
      if (!mesh) {
        return;
      }
      const state = useSimStore.getState();
      for (let index = 0; index < MINOR_NEPTUNE_MOONS.length; index += 1) {
        const moon = MINOR_NEPTUNE_MOONS[index];
        const position = moonPositions.current.get(moon.id);
        if (!position) {
          continue;
        }
        computeMoonPosition3D(
          moon,
          moon.category === "regular" ? innerDays : outerDays,
          position,
          moon.category === "regular"
            ? NEPTUNE_GROUP_QUATERNION
            : undefined,
        );
        const groupVisible =
          moon.category === "regular"
            ? state.showInnerMoons
            : state.showOuterMoons;
        scratch.scale
          .copy(scaleFactors[index])
          .multiplyScalar(groupVisible ? moonScales[index] : 0);
        scratch.matrix.compose(
          position,
          orientations[index],
          scratch.scale,
        );
        mesh.setMatrixAt(index, scratch.matrix);
        const label = labelRefs.current[index];
        if (label) {
          label.position.copy(position);
        }
      }
      if (tritonLabelRef.current) {
        tritonLabelRef.current.position.copy(tritonPosition.current);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    [
      moonPositions,
      moonScales,
      orientations,
      scaleFactors,
      scratch,
      tritonPosition,
    ],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }
    const color = new Color();
    MINOR_NEPTUNE_MOONS.forEach((moon, index) => {
      color.set(moon.albedoColor);
      mesh.setColorAt(index, color);
    });
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    updateSystem(0, 0);
  }, [updateSystem]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
      for (const line of orbitLines) {
        line.geometry.dispose();
        line.material.dispose();
      }
    };
  }, [geometry, material, orbitLines]);

  useEffect(() => {
    for (const line of orbitLines) {
      line.material.opacity =
        line.moon.id === selectedMoonId ? 0.85 : line.baseOpacity;
    }
  }, [orbitLines, selectedMoonId]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.25);
    innerDaysRef.current +=
      step * timeScale * INNER_DAYS_PER_SECOND;
    outerDaysRef.current +=
      step *
      timeScale *
      outerMoonSpeedMultiplier *
      OUTER_DAYS_PER_SECOND;
    updateSystem(innerDaysRef.current, outerDaysRef.current);
  });

  const handleMoonClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.instanceId === undefined) {
      return;
    }
    const moon = MINOR_NEPTUNE_MOONS[event.instanceId];
    if (!moon) {
      return;
    }
    event.stopPropagation();
    neptuneAudio.playUiClick("select");
    selectMoon(moon.id);
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    document.body.style.cursor = "pointer";
  };

  const handlePointerOut = () => {
    document.body.style.cursor = "";
  };

  const handleLabelClick = (
    moon: MoonDef,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    event.stopPropagation();
    neptuneAudio.playUiClick("select");
    selectMoon(moon.id);
  };

  const handleTritonLabelClick = (
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    event.stopPropagation();
    neptuneAudio.playUiClick("select");
    selectMoon("triton");
  };

  return (
    <>
      <instancedMesh
        ref={meshRef}
        args={instancedArgs}
        frustumCulled={false}
        onClick={handleMoonClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />

      <group visible={showMoonOrbits && showInnerMoons}>
        {innerOrbits.map((line) => (
          <lineSegments
            key={line.moon.id}
            geometry={line.geometry}
            material={line.material}
            frustumCulled={false}
          />
        ))}
      </group>

      <group visible={showMoonOrbits && showOuterMoons}>
        {outerOrbits.map((line) => (
          <lineSegments
            key={line.moon.id}
            geometry={line.geometry}
            material={line.material}
            frustumCulled={false}
          />
        ))}
      </group>

      {showMoonLabels && !voyagerOpticalView
        ? MINOR_NEPTUNE_MOONS.map((moon, index) => {
            const groupVisible =
              moon.category === "regular"
                ? showInnerMoons
                : showOuterMoons;
            if (!groupVisible) {
              return null;
            }
            const selected = selectedMoonId === moon.id;
            return (
              <group
                key={moon.id}
                ref={(node) => {
                  labelRefs.current[index] = node;
                }}
              >
                <Html
                  center
                  zIndexRange={[3, 0]}
                  style={{ pointerEvents: "none" }}
                >
                  <button
                    type="button"
                    className={`moon-label is-${getMoonOrbitTone(
                      moon,
                    )} ${selected ? "is-selected" : ""}`}
                    onClick={(event) => handleLabelClick(moon, event)}
                  >
                    {moon.nameEs}
                  </button>
                </Html>
              </group>
            );
          })
        : null}

      {showMoonLabels && !voyagerOpticalView && showOuterMoons ? (
        <group ref={tritonLabelRef}>
          <Html
            center
            zIndexRange={[3, 0]}
            style={{ pointerEvents: "none" }}
          >
            <button
              type="button"
              className={`moon-label is-retrograde ${
                selectedMoonId === "triton" ? "is-selected" : ""
              }`}
              onClick={handleTritonLabelClick}
            >
              Tritón
            </button>
          </Html>
        </group>
      ) : null}
    </>
  );
}
