import { Color, Vector3 } from "three";

export interface BrightStar {
  readonly id: string;
  readonly name: string;
  readonly raHours: number;
  readonly decDeg: number;
  readonly vMag: number;
  readonly bvIndex: number;
}

// J2000 positions and B-V indices for the brightest navigation stars.
export const BRIGHT_STARS: readonly BrightStar[] = [
  { id: "sirius", name: "Sirius", raHours: 6.75248, decDeg: -16.7161, vMag: -1.46, bvIndex: 0.0 },
  { id: "canopus", name: "Canopus", raHours: 6.3992, decDeg: -52.6957, vMag: -0.74, bvIndex: 0.15 },
  { id: "alpha_centauri", name: "Alpha Centauri", raHours: 14.66014, decDeg: -60.8354, vMag: -0.27, bvIndex: 0.71 },
  { id: "arcturus", name: "Arcturus", raHours: 14.26103, decDeg: 19.1824, vMag: -0.05, bvIndex: 1.23 },
  { id: "vega", name: "Vega", raHours: 18.61565, decDeg: 38.7837, vMag: 0.03, bvIndex: 0.0 },
  { id: "capella", name: "Capella", raHours: 5.27815, decDeg: 45.998, vMag: 0.08, bvIndex: 0.8 },
  { id: "rigel", name: "Rigel", raHours: 5.2423, decDeg: -8.2016, vMag: 0.13, bvIndex: -0.03 },
  { id: "procyon", name: "Procyon", raHours: 7.65503, decDeg: 5.225, vMag: 0.34, bvIndex: 0.42 },
  { id: "achernar", name: "Achernar", raHours: 1.62856, decDeg: -57.2368, vMag: 0.46, bvIndex: -0.16 },
  { id: "betelgeuse", name: "Betelgeuse", raHours: 5.91953, decDeg: 7.407, vMag: 0.5, bvIndex: 1.85 },
  { id: "hadar", name: "Hadar", raHours: 14.06372, decDeg: -60.373, vMag: 0.61, bvIndex: -0.23 },
  { id: "altair", name: "Altair", raHours: 19.84639, decDeg: 8.8683, vMag: 0.76, bvIndex: 0.22 },
  { id: "acrux", name: "Acrux", raHours: 12.4433, decDeg: -63.0991, vMag: 0.77, bvIndex: -0.24 },
  { id: "aldebaran", name: "Aldebaran", raHours: 4.59868, decDeg: 16.5093, vMag: 0.86, bvIndex: 1.54 },
  { id: "spica", name: "Spica", raHours: 13.41988, decDeg: -11.1613, vMag: 0.98, bvIndex: -0.23 },
  { id: "antares", name: "Antares", raHours: 16.49013, decDeg: -26.432, vMag: 1.06, bvIndex: 1.83 },
  { id: "pollux", name: "Pollux", raHours: 7.75526, decDeg: 28.0262, vMag: 1.14, bvIndex: 1.0 },
  { id: "fomalhaut", name: "Fomalhaut", raHours: 22.96084, decDeg: -29.6222, vMag: 1.16, bvIndex: 0.09 },
  { id: "deneb", name: "Deneb", raHours: 20.69053, decDeg: 45.2803, vMag: 1.25, bvIndex: 0.09 },
  { id: "mimosa", name: "Mimosa", raHours: 12.79535, decDeg: -59.6888, vMag: 1.25, bvIndex: -0.23 },
  { id: "regulus", name: "Regulus", raHours: 10.13952, decDeg: 11.9672, vMag: 1.35, bvIndex: -0.11 },
  { id: "adhara", name: "Adhara", raHours: 6.9771, decDeg: -28.9721, vMag: 1.5, bvIndex: -0.21 },
  { id: "castor", name: "Castor", raHours: 7.57667, decDeg: 31.8883, vMag: 1.58, bvIndex: 0.03 },
  { id: "shaula", name: "Shaula", raHours: 17.56014, decDeg: -37.1038, vMag: 1.62, bvIndex: -0.22 },
  { id: "gacrux", name: "Gacrux", raHours: 12.51943, decDeg: -57.1132, vMag: 1.63, bvIndex: 1.59 },
  { id: "bellatrix", name: "Bellatrix", raHours: 5.41885, decDeg: 6.3497, vMag: 1.64, bvIndex: -0.23 },
  { id: "elnath", name: "Elnath", raHours: 5.4382, decDeg: 28.6079, vMag: 1.65, bvIndex: -0.13 },
  { id: "miaplacidus", name: "Miaplacidus", raHours: 9.22, decDeg: -69.7172, vMag: 1.67, bvIndex: 0.07 },
  { id: "alnilam", name: "Alnilam", raHours: 5.60356, decDeg: -1.2019, vMag: 1.69, bvIndex: -0.18 },
  { id: "alnitak", name: "Alnitak", raHours: 5.67931, decDeg: -1.9426, vMag: 1.74, bvIndex: -0.21 },
  { id: "alioth", name: "Alioth", raHours: 12.90049, decDeg: 55.9598, vMag: 1.77, bvIndex: -0.02 },
  { id: "dubhe", name: "Dubhe", raHours: 11.06213, decDeg: 61.751, vMag: 1.79, bvIndex: 1.07 },
  { id: "mirfak", name: "Mirfak", raHours: 3.40538, decDeg: 49.8612, vMag: 1.79, bvIndex: 0.48 },
  { id: "kaus_australis", name: "Kaus Australis", raHours: 18.40287, decDeg: -34.3846, vMag: 1.79, bvIndex: -0.03 },
  { id: "wezen", name: "Wezen", raHours: 7.13986, decDeg: -26.3932, vMag: 1.83, bvIndex: 0.67 },
  { id: "alkaid", name: "Alkaid", raHours: 13.79235, decDeg: 49.3133, vMag: 1.86, bvIndex: -0.19 },
  { id: "sargas", name: "Sargas", raHours: 17.62203, decDeg: -42.9978, vMag: 1.86, bvIndex: 0.4 },
  { id: "avior", name: "Avior", raHours: 8.3752, decDeg: -59.51, vMag: 1.86, bvIndex: 1.28 },
  { id: "alhena", name: "Alhena", raHours: 6.62853, decDeg: 16.3993, vMag: 1.93, bvIndex: 0.0 },
  { id: "peacock", name: "Peacock", raHours: 20.42746, decDeg: -56.7351, vMag: 1.94, bvIndex: -0.2 },
  { id: "alsephina", name: "Alsephina", raHours: 8.7451, decDeg: -54.7086, vMag: 1.96, bvIndex: 0.04 },
  { id: "polaris", name: "Polaris", raHours: 2.5303, decDeg: 89.2641, vMag: 1.98, bvIndex: 0.6 },
  { id: "hamal", name: "Hamal", raHours: 2.11956, decDeg: 23.4624, vMag: 2.0, bvIndex: 1.15 },
  { id: "diphda", name: "Diphda", raHours: 0.72649, decDeg: -17.9866, vMag: 2.04, bvIndex: 1.02 },
  { id: "nunki", name: "Nunki", raHours: 18.92109, decDeg: -26.2967, vMag: 2.05, bvIndex: -0.13 },
  { id: "menkent", name: "Menkent", raHours: 14.1114, decDeg: -36.37, vMag: 2.06, bvIndex: 1.01 },
  { id: "alpheratz", name: "Alpheratz", raHours: 0.1398, decDeg: 29.0904, vMag: 2.06, bvIndex: -0.11 },
  { id: "mirach", name: "Mirach", raHours: 1.16219, decDeg: 35.6206, vMag: 2.06, bvIndex: 1.58 },
  { id: "saiph", name: "Saiph", raHours: 5.79594, decDeg: -9.6696, vMag: 2.06, bvIndex: -0.17 },
  { id: "algieba", name: "Algieba", raHours: 10.33287, decDeg: 19.8415, vMag: 2.08, bvIndex: 1.13 },
  { id: "kochab", name: "Kochab", raHours: 14.84509, decDeg: 74.1555, vMag: 2.08, bvIndex: 1.47 },
  { id: "rasalhague", name: "Rasalhague", raHours: 17.58224, decDeg: 12.56, vMag: 2.08, bvIndex: 0.15 },
  { id: "algol", name: "Algol", raHours: 3.13614, decDeg: 40.9556, vMag: 2.12, bvIndex: -0.05 },
  { id: "denebola", name: "Denebola", raHours: 11.81766, decDeg: 14.5721, vMag: 2.13, bvIndex: 0.09 },
  { id: "muhlifain", name: "Muhlifain", raHours: 12.69197, decDeg: -48.9599, vMag: 2.17, bvIndex: -0.01 },
  { id: "mintaka", name: "Mintaka", raHours: 5.53344, decDeg: -0.2991, vMag: 2.23, bvIndex: -0.22 },
  { id: "suhail", name: "Suhail", raHours: 9.13327, decDeg: -43.4326, vMag: 2.23, bvIndex: 1.66 },
  { id: "aspidiske", name: "Aspidiske", raHours: 9.28484, decDeg: -59.2752, vMag: 2.21, bvIndex: 0.18 },
  { id: "alnair", name: "Alnair", raHours: 22.1372, decDeg: -46.961, vMag: 1.74, bvIndex: -0.13 },
  { id: "sadr", name: "Sadr", raHours: 20.37047, decDeg: 40.2567, vMag: 2.23, bvIndex: 0.67 },
  { id: "merak", name: "Merak", raHours: 11.0307, decDeg: 56.3825, vMag: 2.37, bvIndex: 0.03 },
  { id: "phecda", name: "Phecda", raHours: 11.8972, decDeg: 53.6948, vMag: 2.44, bvIndex: 0.04 },
  { id: "megrez", name: "Megrez", raHours: 12.2571, decDeg: 57.0326, vMag: 3.31, bvIndex: 0.08 },
  { id: "mizar", name: "Mizar", raHours: 13.3988, decDeg: 54.9254, vMag: 2.23, bvIndex: 0.02 },
  { id: "mirzam", name: "Mirzam", raHours: 6.3783, decDeg: -17.9559, vMag: 1.98, bvIndex: -0.23 },
  { id: "aludra", name: "Aludra", raHours: 7.4016, decDeg: -29.3031, vMag: 2.45, bvIndex: -0.08 },
  { id: "imai", name: "Imai", raHours: 12.2524, decDeg: -58.7489, vMag: 2.79, bvIndex: -0.23 },
  { id: "dschubba", name: "Dschubba", raHours: 16.0056, decDeg: -22.6217, vMag: 2.29, bvIndex: -0.12 },
  { id: "graffias", name: "Graffias", raHours: 16.0906, decDeg: -19.8055, vMag: 2.62, bvIndex: -0.08 },
  { id: "gienah_cyg", name: "Gienah Cygni", raHours: 20.7702, decDeg: 33.9703, vMag: 2.48, bvIndex: 1.03 },
  { id: "albireo", name: "Albireo", raHours: 19.512, decDeg: 27.9597, vMag: 3.05, bvIndex: 1.13 },
  { id: "ascella", name: "Ascella", raHours: 19.0435, decDeg: -29.8801, vMag: 2.6, bvIndex: 0.08 },
  { id: "kaus_media", name: "Kaus Media", raHours: 18.3499, decDeg: -29.8281, vMag: 2.72, bvIndex: 1.38 },
  { id: "kaus_borealis", name: "Kaus Borealis", raHours: 18.4662, decDeg: -25.4217, vMag: 2.82, bvIndex: 1.04 },
  { id: "alnasl", name: "Alnasl", raHours: 18.0968, decDeg: -30.4241, vMag: 2.98, bvIndex: 1.0 },
  { id: "sheliak", name: "Sheliak", raHours: 18.8347, decDeg: 33.3627, vMag: 3.52, bvIndex: 0.0 },
  { id: "sulafat", name: "Sulafat", raHours: 18.9824, decDeg: 32.6896, vMag: 3.25, bvIndex: -0.05 },
];

export const BRIGHT_STARS_BY_ID: ReadonlyMap<string, BrightStar> =
  new Map(BRIGHT_STARS.map((star) => [star.id, star] as const));

export const OBLIQUITY_J2000_RAD = (23.4393 * Math.PI) / 180;

// Galactic basis in the scene's J2000 ecliptic frame (+Y = ecliptic north).
// galUp: ecliptic lambda 180.0 deg, beta +29.81 deg.
// galCenter: lambda 266.84 deg, beta -5.54 deg, orthonormalized against galUp.
export const GALACTIC_UP_XYZ = [
  -0.867678702, 0.497125407, 0.0,
] as const;
export const GALACTIC_CENTER_XYZ = [
  -0.05520182, -0.09634881, 0.99381571,
] as const;
export const GALACTIC_SIDE_XYZ = [
  0.49405104, 0.86231273, 0.11104203,
] as const;

export const GALACTIC_UP = new Vector3(...GALACTIC_UP_XYZ);
export const GALACTIC_CENTER = new Vector3(...GALACTIC_CENTER_XYZ);
export const GALACTIC_SIDE = new Vector3(...GALACTIC_SIDE_XYZ);

export function equatorialToEclipticDir(
  raHours: number,
  decDeg: number,
  outVec: Vector3,
): Vector3 {
  const ra = raHours * 15 * (Math.PI / 180);
  const dec = decDeg * (Math.PI / 180);
  const cosDec = Math.cos(dec);
  const xEq = cosDec * Math.cos(ra);
  const yEq = cosDec * Math.sin(ra);
  const zEq = Math.sin(dec);
  const cosEps = Math.cos(OBLIQUITY_J2000_RAD);
  const sinEps = Math.sin(OBLIQUITY_J2000_RAD);
  const yEcl = yEq * cosEps + zEq * sinEps;
  const zEcl = -yEq * sinEps + zEq * cosEps;
  return outVec.set(xEq, zEcl, -yEcl).normalize();
}

export function bvToBlackbodyRgb(
  bvIndex: number,
  outColor: Color,
): Color {
  const bv = Math.min(2.2, Math.max(-0.4, bvIndex));
  const temperature = Math.min(
    30_000,
    Math.max(
      1_800,
      4_600 *
        (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)),
    ),
  );
  const t = temperature / 100;
  let r: number;
  let g: number;
  let b: number;

  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b =
      t <= 19
        ? 0
        : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }

  const red = srgbChannelToLinear(r);
  const green = srgbChannelToLinear(g);
  const blue = srgbChannelToLinear(b);
  const whiteMix = Math.max(0, 1 - Math.abs(bv) * 1.8) * 0.35;
  outColor.setRGB(
    red + (1 - red) * whiteMix,
    green + (1 - green) * whiteMix,
    blue + (1 - blue) * whiteMix,
  );
  return outColor;
}

function srgbChannelToLinear(channel: number): number {
  const value = Math.min(1, Math.max(0, channel / 255));
  return value <= 0.04045
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
}
