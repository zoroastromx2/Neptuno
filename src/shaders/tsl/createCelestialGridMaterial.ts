import { AdditiveBlending, BackSide } from "three";
import {
  MeshBasicNodeMaterial,
  type Node,
} from "three/webgpu";
import {
  Fn,
  abs,
  asin,
  atan,
  clamp,
  dot,
  exp,
  fwidth,
  length,
  max,
  oneMinus,
  positionLocal,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  GALACTIC_CENTER_VEC3,
  GALACTIC_EAST_VEC3,
  GALACTIC_NORTH_POLE_VEC3,
} from "@/math/celestialBasis";

const ECLIPTIC_COLOR = vec3(0.2, 0.72, 0.88);
const GALACTIC_COLOR = vec3(0.88, 0.64, 0.28);

export function createCelestialGridMaterial() {
  const uEclipticOpacity = uniform(0);
  const uGalacticOpacity = uniform(0);
  const material = new MeshBasicNodeMaterial();
  material.side = BackSide;
  material.transparent = true;
  material.depthWrite = false;
  material.depthTest = true;
  material.blending = AdditiveBlending;

  const galUp = vec3(
    GALACTIC_NORTH_POLE_VEC3.x,
    GALACTIC_NORTH_POLE_VEC3.y,
    GALACTIC_NORTH_POLE_VEC3.z,
  );
  const galCenter = vec3(
    GALACTIC_CENTER_VEC3.x,
    GALACTIC_CENTER_VEC3.y,
    GALACTIC_CENTER_VEC3.z,
  );
  const galEast = vec3(
    GALACTIC_EAST_VEC3.x,
    GALACTIC_EAST_VEC3.y,
    GALACTIC_EAST_VEC3.z,
  );

  const evalCoordGrid = (
    lon: Node<"float">,
    lat: Node<"float">,
    sinLat: Node<"float">,
  ) => {
    const wEq = max(fwidth(lat), 0.0004);
    const equator = oneMinus(
      smoothstep(0.0, wEq.mul(1.65), abs(lat)),
    );

    const latWave = abs(sin(lat.mul(6.0)));
    const wLat = max(fwidth(latWave), 0.0005);
    const parallel = oneMinus(
      smoothstep(0.0, wLat.mul(1.25), latWave),
    )
      .mul(0.28)
      .mul(smoothstep(0.05, 0.15, abs(lat)));

    const lonWave30 = abs(sin(lon.mul(6.0)));
    const wLon = max(fwidth(lonWave30), 0.0005);
    const meridianLine = oneMinus(
      smoothstep(0.0, wLon.mul(1.25), lonWave30),
    ).mul(
      oneMinus(
        smoothstep(0.92, 0.994, abs(sinLat)),
      ),
    );
    const meridian = meridianLine.mul(0.24);

    const majorMask = oneMinus(
      smoothstep(0.022, 0.028, abs(lat)),
    );
    const majorTicks = meridianLine
      .mul(majorMask)
      .mul(0.95);

    const lonWave10 = abs(sin(lon.mul(18.0)));
    const wLon10 = max(fwidth(lonWave10), 0.0005);
    const minorLine = oneMinus(
      smoothstep(0.0, wLon10.mul(1.25), lonWave10),
    );
    const minorMask = oneMinus(
      smoothstep(0.009, 0.013, abs(lat)),
    );
    const minorTicks = minorLine
      .mul(minorMask)
      .mul(0.48);

    return clamp(
      equator
        .add(parallel)
        .add(meridian)
        .add(majorTicks)
        .add(minorTicks),
      0.0,
      1.0,
    );
  };

  const gridRgba = Fn(() => {
    const dir = positionLocal.normalize();

    const eclSinLat = clamp(dir.y, -1.0, 1.0);
    const eclLat = asin(eclSinLat);
    const eclLon = atan(dir.z, dir.x.add(1e-6));
    const eclGrid = evalCoordGrid(eclLon, eclLat, eclSinLat);

    const eclLonAbs = abs(eclLon);
    const eclLatAbs = abs(eclLat);
    const crossLonArm = oneMinus(
      smoothstep(0.0006, 0.0016, eclLatAbs),
    ).mul(oneMinus(smoothstep(0.004, 0.008, eclLonAbs)));
    const crossLatArm = oneMinus(
      smoothstep(0.0006, 0.0016, eclLonAbs),
    ).mul(oneMinus(smoothstep(0.004, 0.008, eclLatAbs)));
    const vernalCross = max(
      crossLonArm,
      crossLatArm,
    ).mul(0.9);

    const galSinLat = clamp(dot(dir, galUp), -1.0, 1.0);
    const galLat = asin(galSinLat);
    const galLon = atan(
      dot(dir, galEast),
      dot(dir, galCenter).add(1e-6),
    );
    const galGrid = evalCoordGrid(galLon, galLat, galSinLat);

    const galCenterDist = length(vec2(galLon, galLat));
    const galCenterCore = exp(
      galCenterDist.mul(galCenterDist).mul(-9000.0),
    ).mul(0.85);
    const galCenterRing = oneMinus(
      smoothstep(
        0.0012,
        0.0032,
        abs(galCenterDist.sub(0.018)),
      ),
    ).mul(0.5);
    const galCenterAccent = max(
      galCenterCore,
      galCenterRing,
    );

    const eclAlpha = clamp(
      eclGrid.add(vernalCross),
      0.0,
      1.0,
    )
      .mul(uEclipticOpacity)
      .mul(0.42);
    const galAlpha = clamp(
      galGrid.add(galCenterAccent),
      0.0,
      1.0,
    )
      .mul(uGalacticOpacity)
      .mul(0.42);

    const eclRgb = ECLIPTIC_COLOR.mul(
      uEclipticOpacity.mul(0.42),
    );
    const galRgb = GALACTIC_COLOR.mul(
      uGalacticOpacity.mul(0.42),
    );
    const rgb = clamp(eclRgb.add(galRgb), 0.0, 0.65);
    const alpha = clamp(
      max(eclAlpha, galAlpha),
      0.0,
      0.65,
    );

    return vec4(rgb, alpha);
  })();

  material.colorNode = gridRgba.rgb;
  material.opacityNode = gridRgba.a;

  return {
    material,
    uniforms: {
      uEclipticOpacity,
      uGalacticOpacity,
    },
  };
}
