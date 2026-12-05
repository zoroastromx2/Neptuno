export interface ConstellationDef {
  readonly id: string;
  readonly nameEs: string;
  readonly iauCode: string;
  readonly edges: readonly (readonly [string, string])[];
  readonly labelStarId: string;
}

export const CONSTELLATIONS: readonly ConstellationDef[] = [
  {
    id: "orion",
    nameEs: "Orión",
    iauCode: "Ori",
    edges: [
      ["betelgeuse", "bellatrix"],
      ["bellatrix", "mintaka"],
      ["mintaka", "alnilam"],
      ["alnilam", "alnitak"],
      ["alnitak", "betelgeuse"],
      ["alnitak", "saiph"],
      ["saiph", "rigel"],
      ["rigel", "mintaka"],
    ],
    labelStarId: "betelgeuse",
  },
  {
    id: "canis_major",
    nameEs: "Can Mayor",
    iauCode: "CMa",
    edges: [
      ["mirzam", "sirius"],
      ["sirius", "wezen"],
      ["wezen", "adhara"],
      ["adhara", "aludra"],
      ["wezen", "aludra"],
    ],
    labelStarId: "sirius",
  },
  {
    id: "carina",
    nameEs: "Quilla",
    iauCode: "Car",
    edges: [
      ["canopus", "miaplacidus"],
      ["canopus", "avior"],
      ["avior", "aspidiske"],
      ["aspidiske", "miaplacidus"],
    ],
    labelStarId: "canopus",
  },
  {
    id: "crux",
    nameEs: "Cruz del Sur",
    iauCode: "Cru",
    edges: [
      ["acrux", "gacrux"],
      ["mimosa", "imai"],
      ["acrux", "mimosa"],
      ["gacrux", "imai"],
    ],
    labelStarId: "acrux",
  },
  {
    id: "scorpius",
    nameEs: "Escorpio",
    iauCode: "Sco",
    edges: [
      ["graffias", "dschubba"],
      ["dschubba", "antares"],
      ["antares", "sargas"],
      ["sargas", "shaula"],
    ],
    labelStarId: "antares",
  },
  {
    id: "sagittarius",
    nameEs: "Sagitario",
    iauCode: "Sgr",
    edges: [
      ["alnasl", "kaus_media"],
      ["kaus_media", "kaus_australis"],
      ["kaus_media", "kaus_borealis"],
      ["kaus_borealis", "nunki"],
      ["nunki", "ascella"],
      ["ascella", "kaus_australis"],
    ],
    labelStarId: "nunki",
  },
  {
    id: "ursa_major",
    nameEs: "Osa Mayor",
    iauCode: "UMa",
    edges: [
      ["dubhe", "merak"],
      ["merak", "phecda"],
      ["phecda", "megrez"],
      ["megrez", "alioth"],
      ["alioth", "mizar"],
      ["mizar", "alkaid"],
      ["megrez", "dubhe"],
    ],
    labelStarId: "dubhe",
  },
  {
    id: "cygnus",
    nameEs: "Cisne",
    iauCode: "Cyg",
    edges: [
      ["deneb", "sadr"],
      ["sadr", "albireo"],
      ["sadr", "gienah_cyg"],
      ["deneb", "gienah_cyg"],
    ],
    labelStarId: "deneb",
  },
  {
    id: "lyra",
    nameEs: "Lira",
    iauCode: "Lyr",
    edges: [
      ["vega", "sheliak"],
      ["vega", "sulafat"],
      ["sheliak", "sulafat"],
    ],
    labelStarId: "vega",
  },
];

export type GuideStarRole = "PRIMARY" | "SECONDARY" | "BACKUP";

export interface GuideStarDef {
  readonly starId: string;
  readonly nameEs: string;
  readonly designationEs: string;
  readonly role: GuideStarRole;
  readonly roleLabelEs: string;
  readonly vMag: number;
  readonly accentHex: string;
  readonly descriptionEs: string;
}

export const VOYAGER_GUIDE_STARS: readonly GuideStarDef[] = [
  {
    starId: "canopus",
    nameEs: "Canopus",
    designationEs: "α Carinae",
    role: "PRIMARY",
    roleLabelEs: "Ref. Primaria Roll (AACS)",
    vMag: -0.74,
    accentHex: "#f59e0b",
    descriptionEs:
      "Estrella guía principal de Voyager 2: a -75.8° de latitud eclíptica, mantiene un ángulo casi perpendicular al Sol durante todo el viaje.",
  },
  {
    starId: "sirius",
    nameEs: "Sirio",
    designationEs: "α Canis Majoris",
    role: "SECONDARY",
    roleLabelEs: "Ref. Secundaria Roll",
    vMag: -1.46,
    accentHex: "#38bdf8",
    descriptionEs:
      "Estrella más brillante del cielo; usada por el Star Tracker durante maniobras de giro y cuando Canopus quedaba oculta.",
  },
  {
    starId: "achernar",
    nameEs: "Achernar",
    designationEs: "α Eridani",
    role: "BACKUP",
    roleLabelEs: "Respaldo Hemisferio Sur",
    vMag: 0.46,
    accentHex: "#a78bfa",
    descriptionEs:
      "Estrella de respaldo austral para calibración de alabeo fuera del plano eclíptico.",
  },
  {
    starId: "vega",
    nameEs: "Vega",
    designationEs: "α Lyrae",
    role: "BACKUP",
    roleLabelEs: "Respaldo Hemisferio Norte",
    vMag: 0.03,
    accentHex: "#67e8f9",
    descriptionEs:
      "Referencia de respaldo en el hemisferio norte celeste para verificaciones de actitud.",
  },
];
