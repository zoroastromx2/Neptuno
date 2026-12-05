import { KM_PER_UNIT } from "@/math/neptuneConstants";

export type MoonCategory = "regular" | "irregular";
export type MoonDirection = "prograde" | "retrograde";
export type MoonOrbitTone = "inner" | "prograde" | "retrograde";

export interface MoonDef {
  id: string;
  nameEs: string;
  nameEn: string;
  category: MoonCategory;
  direction: MoonDirection;
  semiMajorAxisKm: number;
  eccentricity: number;
  inclinationDeg: number;
  orbitalPeriodDays: number;
  radiusKm: number;
  lanDeg: number;
  argPeriapsisDeg: number;
  meanAnomalyEpochDeg: number;
  albedoColor: string;
  discoveryYear: number;
  summaryEs: string;
  isHeroMesh?: boolean;
}

export const REGULAR_INNER_MOONS: readonly MoonDef[] = [
  {
    id: "naiad",
    nameEs: "Náyade",
    nameEn: "Naiad",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 48224,
    eccentricity: 0.0004,
    inclinationDeg: 4.69,
    orbitalPeriodDays: 0.2944,
    radiusKm: 30.2,
    lanDeg: 120,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 0,
    albedoColor: "#7f8284",
    discoveryYear: 1989,
    summaryEs:
      "Luna más interna, órbita inclinada 4.7° dentro del Anillo Galle.",
  },
  {
    id: "thalassa",
    nameEs: "Talasa",
    nameEn: "Thalassa",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 50074,
    eccentricity: 0.0002,
    inclinationDeg: 0.14,
    orbitalPeriodDays: 0.3115,
    radiusKm: 40.7,
    lanDeg: 200,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 120,
    albedoColor: "#8f8d87",
    discoveryYear: 1989,
    summaryEs:
      "Resonancia orbital cercana con Náyade entre Galle y Le Verrier.",
  },
  {
    id: "despina",
    nameEs: "Despina",
    nameEn: "Despina",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 52526,
    eccentricity: 0.0002,
    inclinationDeg: 0.06,
    orbitalPeriodDays: 0.3347,
    radiusKm: 78.0,
    lanDeg: 300,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 240,
    albedoColor: "#989084",
    discoveryYear: 1989,
    summaryEs:
      "Luna pastora interna del Anillo Le Verrier.",
  },
  {
    id: "galatea",
    nameEs: "Galatea",
    nameEn: "Galatea",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 61953,
    eccentricity: 0.0001,
    inclinationDeg: 0.03,
    orbitalPeriodDays: 0.4287,
    radiusKm: 87.4,
    lanDeg: 45,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 30,
    albedoColor: "#a49d92",
    discoveryYear: 1989,
    summaryEs:
      "Pastora en resonancia 42:43 que confina los arcos del Anillo Adams.",
  },
  {
    id: "larissa",
    nameEs: "Larisa",
    nameEn: "Larissa",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 73548,
    eccentricity: 0.0014,
    inclinationDeg: 0.20,
    orbitalPeriodDays: 0.5547,
    radiusKm: 97.0,
    lanDeg: 160,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 200,
    albedoColor: "#737476",
    discoveryYear: 1981,
    summaryEs:
      "Cuerpo oscuro y muy craterizado justo fuera del Anillo Adams.",
  },
  {
    id: "hippocamp",
    nameEs: "Hipocampo",
    nameEn: "Hippocamp",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 105283,
    eccentricity: 0.0005,
    inclinationDeg: 0.06,
    orbitalPeriodDays: 0.95,
    radiusKm: 17.4,
    lanDeg: 250,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 300,
    albedoColor: "#8a8985",
    discoveryYear: 2013,
    summaryEs:
      "Luna más pequeña de Neptuno, probable fragmento desprendido de Proteo.",
  },
  {
    id: "proteus",
    nameEs: "Proteo",
    nameEn: "Proteus",
    category: "regular",
    direction: "prograde",
    semiMajorAxisKm: 117647,
    eccentricity: 0.0005,
    inclinationDeg: 0.075,
    orbitalPeriodDays: 1.1223,
    radiusKm: 210.0,
    lanDeg: 20,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 90,
    albedoColor: "#6f7476",
    discoveryYear: 1989,
    summaryEs:
      "Mayor luna regular interior; poliedro oscuro al límite de forma esférica.",
  },
] as const;

export const IRREGULAR_OUTER_MOONS: readonly MoonDef[] = [
  {
    id: "triton",
    nameEs: "Tritón",
    nameEn: "Triton",
    category: "irregular",
    direction: "retrograde",
    semiMajorAxisKm: 354759,
    eccentricity: 0.000016,
    inclinationDeg: 156.885,
    orbitalPeriodDays: -5.8769,
    radiusKm: 1353.4,
    lanDeg: 178.1,
    argPeriapsisDeg: 0,
    meanAnomalyEpochDeg: 0,
    albedoColor: "#b3a6a4",
    discoveryYear: 1846,
    summaryEs:
      "Luna mayor y única gran satélite retrógrado; nitrógeno helado, terreno cantaloupe y géiseres criovolcánicos.",
    isHeroMesh: true,
  },
  {
    id: "nereid",
    nameEs: "Nereida",
    nameEn: "Nereid",
    category: "irregular",
    direction: "prograde",
    semiMajorAxisKm: 5513818,
    eccentricity: 0.749,
    inclinationDeg: 7.09,
    orbitalPeriodDays: 360.14,
    radiusKm: 178.5,
    lanDeg: 327.2,
    argPeriapsisDeg: 197.1,
    meanAnomalyEpochDeg: 78.4,
    albedoColor: "#8c8a84",
    discoveryYear: 1949,
    summaryEs:
      "Una de las órbitas más excéntricas del Sistema Solar (e = 0.749).",
  },
  {
    id: "halimede",
    nameEs: "Halimede",
    nameEn: "Halimede",
    category: "irregular",
    direction: "retrograde",
    semiMajorAxisKm: 16611000,
    eccentricity: 0.265,
    inclinationDeg: 112.7,
    orbitalPeriodDays: -1879.1,
    radiusKm: 31.0,
    lanDeg: 112.4,
    argPeriapsisDeg: 49.6,
    meanAnomalyEpochDeg: 210.7,
    albedoColor: "#77797e",
    discoveryYear: 2002,
    summaryEs:
      "Luna retrógrada gris, posible fragmento antiguo de Nereida.",
  },
  {
    id: "sao",
    nameEs: "Sao",
    nameEn: "Sao",
    category: "irregular",
    direction: "prograde",
    semiMajorAxisKm: 22228000,
    eccentricity: 0.137,
    inclinationDeg: 53.5,
    orbitalPeriodDays: 2912.7,
    radiusKm: 22.0,
    lanDeg: 54.9,
    argPeriapsisDeg: 73.9,
    meanAnomalyEpochDeg: 300.2,
    albedoColor: "#9a8a75",
    discoveryYear: 2002,
    summaryEs:
      "Luna irregular prógrada en resonancia Kozai con el Sol.",
  },
  {
    id: "s2002n5",
    nameEs: "S/2002 N 5",
    nameEn: "S/2002 N 5",
    category: "irregular",
    direction: "prograde",
    semiMajorAxisKm: 23365000,
    eccentricity: 0.433,
    inclinationDeg: 46.3,
    orbitalPeriodDays: 3141.0,
    radiusKm: 19.0,
    lanDeg: 49.2,
    argPeriapsisDeg: 126.8,
    meanAnomalyEpochDeg: 42.6,
    albedoColor: "#8b8174",
    discoveryYear: 2024,
    summaryEs:
      "Miembro del grupo prógrado de Sao, confirmada en 2024.",
  },
  {
    id: "laomedeia",
    nameEs: "Laomedeia",
    nameEn: "Laomedeia",
    category: "irregular",
    direction: "prograde",
    semiMajorAxisKm: 23567000,
    eccentricity: 0.397,
    inclinationDeg: 37.9,
    orbitalPeriodDays: 3171.3,
    radiusKm: 21.0,
    lanDeg: 43.7,
    argPeriapsisDeg: 211.4,
    meanAnomalyEpochDeg: 155.3,
    albedoColor: "#908578",
    discoveryYear: 2002,
    summaryEs:
      "Luna irregular prógrada exterior del grupo de Sao.",
  },
  {
    id: "psamathe",
    nameEs: "Psámate",
    nameEn: "Psamathe",
    category: "irregular",
    direction: "retrograde",
    semiMajorAxisKm: 46695000,
    eccentricity: 0.462,
    inclinationDeg: 137.4,
    orbitalPeriodDays: -9115.9,
    radiusKm: 20.0,
    lanDeg: 147.1,
    argPeriapsisDeg: 58.7,
    meanAnomalyEpochDeg: 270.9,
    albedoColor: "#7a7682",
    discoveryYear: 2003,
    summaryEs:
      "Órbita retrógrada extrema de ~25 años alrededor de Neptuno.",
  },
  {
    id: "neso",
    nameEs: "Neso",
    nameEn: "Neso",
    category: "irregular",
    direction: "retrograde",
    semiMajorAxisKm: 49285000,
    eccentricity: 0.455,
    inclinationDeg: 132.6,
    orbitalPeriodDays: -9740.7,
    radiusKm: 30.0,
    lanDeg: 138.6,
    argPeriapsisDeg: 19.3,
    meanAnomalyEpochDeg: 96.5,
    albedoColor: "#777a81",
    discoveryYear: 2002,
    summaryEs:
      "Tarda ~26.7 años en completar una sola vuelta retrógrada.",
  },
  {
    id: "s2021n1",
    nameEs: "S/2021 N 1",
    nameEn: "S/2021 N 1",
    category: "irregular",
    direction: "retrograde",
    semiMajorAxisKm: 50624000,
    eccentricity: 0.503,
    inclinationDeg: 135.2,
    orbitalPeriodDays: -10018.0,
    radiusKm: 12.0,
    lanDeg: 141.8,
    argPeriapsisDeg: 88.2,
    meanAnomalyEpochDeg: 319.6,
    albedoColor: "#6f7177",
    discoveryYear: 2024,
    summaryEs:
      "Luna más lejana y tenue conocida de Neptuno (período ~27.4 años).",
  },
] as const;

export const ALL_NEPTUNE_MOONS: readonly MoonDef[] = [
  ...REGULAR_INNER_MOONS,
  ...IRREGULAR_OUTER_MOONS,
];

export const MINOR_NEPTUNE_MOONS: readonly MoonDef[] =
  ALL_NEPTUNE_MOONS.filter((moon) => moon.isHeroMesh !== true);

export const MOON_VISUAL_SIZE_BOOST = 5.5;
export const MOON_MIN_VISUAL_RADIUS = 0.045;

export function getMoonById(id: string | null): MoonDef | null {
  if (!id) {
    return null;
  }
  return ALL_NEPTUNE_MOONS.find((moon) => moon.id === id) ?? null;
}

export function getMoonVisualRadiusWorld(moon: MoonDef): number {
  return Math.max(
    MOON_MIN_VISUAL_RADIUS,
    (moon.radiusKm / KM_PER_UNIT) * MOON_VISUAL_SIZE_BOOST,
  );
}

export function getMoonOrbitTone(moon: MoonDef): MoonOrbitTone {
  if (moon.category === "regular") {
    return "inner";
  }
  return moon.direction === "prograde" ? "prograde" : "retrograde";
}
