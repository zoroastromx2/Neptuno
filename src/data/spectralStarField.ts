import {
  Color,
  InstancedBufferAttribute,
  PlaneGeometry,
  Vector3,
} from "three";
import {
  BRIGHT_STARS,
  bvToBlackbodyRgb,
  equatorialToEclipticDir,
} from "./brightStarsCatalog";
import {
  GALACTIC_CENTER_VEC3,
  GALACTIC_EAST_VEC3,
  GALACTIC_NORTH_POLE_VEC3,
} from "@/math/celestialBasis";

export const PROCEDURAL_STAR_COUNT = 4_440;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function writeDirection(
  array: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
): void {
  const offset = index * 3;
  array[offset] = x;
  array[offset + 1] = y;
  array[offset + 2] = z;
}

function writeColor(
  array: Float32Array,
  index: number,
  color: Color,
): void {
  const offset = index * 3;
  array[offset] = color.r;
  array[offset + 1] = color.g;
  array[offset + 2] = color.b;
}

export function createSpectralStarGeometry(): {
  geometry: PlaneGeometry;
  count: number;
} {
  const count = BRIGHT_STARS.length + PROCEDURAL_STAR_COUNT;
  const dirs = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const brightness = new Float32Array(count);
  const random = seededRandom(2707);
  const direction = new Vector3();
  const color = new Color();

  for (let index = 0; index < BRIGHT_STARS.length; index += 1) {
    const star = BRIGHT_STARS[index];
    equatorialToEclipticDir(star.raHours, star.decDeg, direction);
    writeDirection(dirs, index, direction.x, direction.y, direction.z);
    bvToBlackbodyRgb(star.bvIndex, color);
    writeColor(colors, index, color);
    const intensity = Math.min(
      1.95,
      Math.max(0.35, 0.32 + (2.4 - star.vMag) * 0.42),
    );
    brightness[index] = intensity;
    sizes[index] = 30 + intensity * 28;
  }

  for (let n = 0; n < PROCEDURAL_STAR_COUNT; n += 1) {
    const index = BRIGHT_STARS.length + n;
    if (random() < 0.65) {
      const lon = random() * Math.PI * 2;
      const lat = Math.max(
        -Math.PI / 2,
        Math.min(
          Math.PI / 2,
          (random() + random() + random() + random() - 2.0) *
            0.13,
        ),
      );
      const cosLat = Math.cos(lat);
      direction
        .copy(GALACTIC_CENTER_VEC3)
        .multiplyScalar(cosLat * Math.cos(lon))
        .addScaledVector(
          GALACTIC_EAST_VEC3,
          cosLat * Math.sin(lon),
        )
        .addScaledVector(
          GALACTIC_NORTH_POLE_VEC3,
          Math.sin(lat),
        )
        .normalize();
    } else {
      const cosPhi = random() * 2 - 1;
      const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
      const theta = random() * Math.PI * 2;
      direction.set(
        sinPhi * Math.cos(theta),
        cosPhi,
        sinPhi * Math.sin(theta),
      );
    }
    writeDirection(dirs, index, direction.x, direction.y, direction.z);

    const bv =
      random() < 0.12
        ? -0.3 + random() * 0.35
        : random() < 0.55
          ? 0.25 + random() * 0.4
          : random() < 0.85
            ? 0.65 + random() * 0.55
            : 1.15 + random() * 0.85;
    bvToBlackbodyRgb(bv, color);
    writeColor(colors, index, color);

    const magnitude = 2.2 + 6.3 * Math.pow(random(), 0.42);
    const intensity = Math.min(
      0.92,
      Math.max(0.15, 0.14 + (7.0 - magnitude) * 0.12),
    );
    brightness[index] = intensity;
    sizes[index] = 22 + intensity * 26;
  }

  const geometry = new PlaneGeometry(1, 1);
  geometry.setAttribute(
    "aStarDir",
    new InstancedBufferAttribute(dirs, 3),
  );
  geometry.setAttribute(
    "aStarColor",
    new InstancedBufferAttribute(colors, 3),
  );
  geometry.setAttribute(
    "aStarSize",
    new InstancedBufferAttribute(sizes, 1),
  );
  geometry.setAttribute(
    "aStarBrightness",
    new InstancedBufferAttribute(brightness, 1),
  );

  return { geometry, count };
}
