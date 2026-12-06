export interface EphemerisFramingHint {
  latitudeDeg: number;
  azimuthOffsetDeg: number;
  distance: number;
  target?: readonly [number, number, number];
}

export interface NeptuneEphemerisEvent {
  id: string;
  titleEs: string;
  epochMs: number;
  recommendedRate: number;
  descriptionEs: string;
  framing: EphemerisFramingHint;
  paletteHint?: "TRUE_COLOR" | "VOYAGER_ENHANCED";
  showRings?: boolean;
  showMethaneCirrus?: boolean;
  showInnerMoons?: boolean;
  voyagerOption?: boolean;
}

export const NEPTUNE_EPHEMERIS_EVENTS: readonly NeptuneEphemerisEvent[] =
  [
    {
      id: "discovery_1846",
      titleEs: "Descubrimiento (1846)",
      epochMs: Date.UTC(1846, 8, 23, 23, 0, 0),
      recommendedRate: 3_600,
      descriptionEs:
        "Johann Galle y Heinrich d'Arrest localizan Neptuno a 1° de la posición predicha por Le Verrier.",
      framing: {
        latitudeDeg: 10,
        azimuthOffsetDeg: 35,
        distance: 82,
        target: [0, 0, 0],
      },
    },
    {
      id: "voyager2_1989",
      titleEs: "Voyager 2 Periapsis (1989)",
      epochMs: Date.UTC(1989, 7, 25, 3, 56, 0),
      recommendedRate: 60,
      descriptionEs:
        "Máxima aproximación a 4.950 km del polo norte; descubrimiento de 6 lunas, arcos Adams y auroras desplazadas 47°.",
      framing: {
        latitudeDeg: 18,
        azimuthOffsetDeg: 25,
        distance: 74,
        target: [0, 0, 0],
      },
      paletteHint: "VOYAGER_ENHANCED",
      voyagerOption: true,
    },
    {
      id: "solstice_2005",
      titleEs: "Solsticio Verano Sur (2005)",
      epochMs: Date.UTC(2005, 2, 6, 0, 0, 0),
      recommendedRate: 3_600,
      descriptionEs:
        "El Polo Sur recibe su máxima insolación en 164,8 años (latitud subsolar -28,3°), intensificando la circulación estacional.",
      framing: {
        latitudeDeg: -32,
        azimuthOffsetDeg: 0,
        distance: 48,
        target: [0, 0, 0],
      },
    },
    {
      id: "first_orbit_2011",
      titleEs: "1.ª Órbita Completa (2011)",
      epochMs: Date.UTC(2011, 6, 12, 22, 27, 0),
      recommendedRate: 3_600,
      descriptionEs:
        "Neptuno completa su primer año orbital completo desde su descubrimiento en 1846.",
      framing: {
        latitudeDeg: 15,
        azimuthOffsetDeg: 30,
        distance: 76,
        target: [0, 0, 0],
      },
    },
    {
      id: "jwst_2022",
      titleEs: "JWST NIRCam (2022)",
      epochMs: Date.UTC(2022, 6, 12, 12, 0, 0),
      recommendedRate: 1_800,
      descriptionEs:
        "Imagen infrarroja del Telescopio James Webb revelando con claridad los anillos de polvo, 7 lunas y nubes altas de metano.",
      framing: {
        latitudeDeg: 22,
        azimuthOffsetDeg: 150,
        distance: 100,
        target: [0, 0, 0],
      },
      showRings: true,
      showMethaneCirrus: true,
      showInnerMoons: true,
    },
    {
      id: "equinox_2046",
      titleEs: "Equinoccio de Neptuno (2046)",
      epochMs: Date.UTC(2046, 6, 8, 15, 13, 0),
      recommendedRate: 3_600,
      descriptionEs:
        "El Sol cruza el ecuador (0,0°), iluminando los anillos de canto y abriendo la ventana principal de tránsitos y eclipses de Tritón.",
      framing: {
        latitudeDeg: 0,
        azimuthOffsetDeg: 75,
        distance: 82,
        target: [0, 0, 0],
      },
    },
  ];

export function getNeptuneEphemerisEventById(
  id: string | null,
): NeptuneEphemerisEvent | null {
  if (!id) {
    return null;
  }
  return (
    NEPTUNE_EPHEMERIS_EVENTS.find(
      (event) => event.id === id,
    ) ?? null
  );
}
