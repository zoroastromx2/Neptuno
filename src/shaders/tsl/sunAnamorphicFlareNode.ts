import type { Node } from "three/webgpu";
import {
  abs,
  clamp,
  exp,
  length,
  max,
  mix,
  oneMinus,
  pow,
  screenUV,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

export function applySunAnamorphicFlare(
  inputColorNode: Node<"vec4">,
  uSunScreenPos: ReturnType<typeof uniform<"vec2">>,
  uResolution: ReturnType<typeof uniform<"vec2">>,
  uFlareStrength: ReturnType<typeof uniform<"float">>,
  uLimbGrazing: ReturnType<typeof uniform<"float">>,
  uFovScale: ReturnType<typeof uniform<"float">>,
): Node<"vec4"> {
  const aspect = uResolution.x.div(max(uResolution.y, 1.0));
  const aspectScale = vec2(aspect, 1.0);
  const d = screenUV.sub(uSunScreenPos);

  const edgeFade = smoothstep(-0.35, 0.05, uSunScreenPos.x)
    .mul(oneMinus(smoothstep(0.95, 1.35, uSunScreenPos.x)))
    .mul(smoothstep(-0.35, 0.05, uSunScreenPos.y))
    .mul(oneMinus(smoothstep(0.95, 1.35, uSunScreenPos.y)));

  const widthScale = mix(
    1.35,
    1.0,
    clamp(uFovScale, 0.2, 1.0),
  );
  const coreStreak = exp(
    abs(d.y).mul(260.0).mul(widthScale).negate(),
  ).mul(exp(abs(d.x).mul(4.8).negate()));
  const wideStreak = exp(
    abs(d.y).mul(48.0).mul(widthScale).negate(),
  ).mul(exp(abs(d.x).mul(2.1).negate()));
  const verticalGlint = exp(
    abs(d.x).mul(320.0).negate(),
  ).mul(exp(abs(d.y).mul(18.0).negate()));

  const axis = vec2(0.5, 0.5).sub(uSunScreenPos);
  const axisLength = length(axis);
  const ghostFade = smoothstep(0.02, 0.14, axisLength).mul(
    oneMinus(
      smoothstep(
        0.58,
        0.86,
        length(screenUV.sub(0.5).mul(aspectScale)),
      ),
    ),
  );

  const ghost1Dist = length(
    screenUV
      .sub(uSunScreenPos.add(axis.mul(0.55)))
      .mul(aspectScale),
  );
  const ghost1 = exp(
    pow(ghost1Dist.div(0.022), 2.0).negate(),
  )
    .mul(0.032)
    .mul(vec3(0.48, 0.84, 1.0));

  const ghost2Dist = length(
    screenUV
      .sub(uSunScreenPos.add(axis.mul(1.25)))
      .mul(aspectScale),
  );
  const ghostRingBase = exp(
    pow(ghost2Dist.sub(0.048).div(0.006), 2.0).negate(),
  );
  const ghostRingR = exp(
    pow(ghost2Dist.sub(0.045).div(0.006), 2.0).negate(),
  );
  const ghostRingB = exp(
    pow(ghost2Dist.sub(0.051).div(0.006), 2.0).negate(),
  );
  const ghost2 = vec3(
    ghostRingR.mul(0.72),
    ghostRingBase.mul(0.9),
    ghostRingB,
  ).mul(0.026);

  const ghost3Dist = length(
    screenUV
      .sub(uSunScreenPos.add(axis.mul(1.85)))
      .mul(aspectScale),
  );
  const ghost3 = exp(
    pow(ghost3Dist.div(0.011), 2.0).negate(),
  )
    .mul(0.038)
    .mul(vec3(0.34, 0.94, 0.96));
  const ghosts = ghost1
    .add(ghost2)
    .add(ghost3)
    .mul(ghostFade);

  const grazingTint = vec3(0.32, 0.88, 1.12);
  const coreTint = mix(
    vec3(0.95, 0.92, 0.86),
    grazingTint,
    uLimbGrazing.mul(0.6),
  );
  const wideTint = mix(
    vec3(0.22, 0.54, 0.98),
    grazingTint,
    uLimbGrazing.mul(0.7),
  );
  const grazingFlash = coreStreak
    .add(wideStreak)
    .mul(uLimbGrazing)
    .mul(0.35)
    .mul(grazingTint);

  const flare = coreStreak
    .mul(coreTint)
    .add(wideStreak.mul(wideTint).mul(0.28))
    .add(verticalGlint.mul(0.08))
    .add(ghosts)
    .add(grazingFlash)
    .mul(edgeFade)
    .mul(uFlareStrength);

  return vec4(inputColorNode.rgb.add(flare), inputColorNode.a);
}
