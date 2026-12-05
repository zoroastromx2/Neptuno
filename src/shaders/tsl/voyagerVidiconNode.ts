import type { Node } from "three/webgpu";
import {
  abs,
  dot,
  float,
  fract,
  hash,
  length,
  max,
  mix,
  oneMinus,
  screenUV,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { uSimShaderTime } from "./simTimeUniform";

export function applyVoyagerVidicon(
  inputColorNode: Node<"vec4">,
  uVidiconEnabled: ReturnType<typeof uniform<"float">>,
  uResolution: ReturnType<typeof uniform<"vec2">>,
): Node<"vec4"> {
  const aspect = uResolution.x.div(uResolution.y);
  const color = inputColorNode.rgb;
  const luma = dot(color, vec3(0.299, 0.587, 0.114));

  const tinted = color
    .mul(vec3(0.55, 0.86, 1.05))
    .add(
      vec3(
        luma.mul(0.1),
        luma.mul(0.16),
        luma.mul(0.22),
      ),
    );
  const contrasted = tinted.mul(tinted.mul(0.22).add(0.82));
  const radial = length(screenUV.sub(0.5).mul(vec2(aspect, 1.0)));
  const vignette = oneMinus(smoothstep(0.28, 0.78, radial));
  const vignetted = contrasted.mul(
    float(0.58).add(vignette.mul(0.42)),
  );

  const cell = fract(screenUV.mul(5.0));
  const centered = cell.sub(0.5);
  const dx = centered.x.mul(aspect);
  const dy = centered.y;
  const thickness = 0.032;
  const arm = 0.23;
  const thinX = oneMinus(
    smoothstep(thickness * 0.72, thickness, abs(dx)),
  );
  const thinY = oneMinus(
    smoothstep(thickness * 0.72, thickness, abs(dy)),
  );
  const longX = oneMinus(
    smoothstep(arm * 0.78, arm, abs(dx)),
  );
  const longY = oneMinus(
    smoothstep(arm * 0.78, arm, abs(dy)),
  );
  const vertical = thinX.mul(longY);
  const horizontal = longX.mul(thinY);
  const reseau = max(vertical, horizontal);
  const etched = mix(
    vignetted,
    vec3(0.01, 0.035, 0.055),
    reseau.mul(0.86),
  );

  const grain = hash(
    screenUV.x
      .mul(uResolution.x)
      .add(screenUV.y.mul(uResolution.y).mul(41.0))
      .add(uSimShaderTime.mul(31.0)),
    )
    .sub(0.5)
    .mul(0.035);
  const vidiconColor = etched.add(vec3(grain));

  return vec4(
    mix(color, vidiconColor, uVidiconEnabled),
    inputColorNode.a,
  );
}
