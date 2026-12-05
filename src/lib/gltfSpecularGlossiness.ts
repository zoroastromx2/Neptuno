import { Color, SRGBColorSpace } from "three";
import type { GLTFLoaderPlugin, GLTFParser } from "three-stdlib";

const EXTENSION_NAME = "KHR_materials_pbrSpecularGlossiness";

interface SpecularGlossinessExtension {
  diffuseFactor?: number[];
  diffuseTexture?: { index: number; texCoord?: number };
  glossinessFactor?: number;
}

type AssignTexture = (
  materialParams: Record<string, unknown>,
  mapName: string,
  mapDef: { index: number; texCoord?: number },
  colorSpace?: string,
) => Promise<unknown>;

interface SpecularGlossinessPlugin extends GLTFLoaderPlugin {
  name: string;
}

// Adaptador mínimo para el material spec-gloss del GLB de Neptuno.
export function createSpecularGlossinessPlugin(
  parser: GLTFParser,
): SpecularGlossinessPlugin {
  return {
    name: EXTENSION_NAME,
    extendMaterialParams(materialIndex, materialParams) {
      const materialDef = parser.json.materials?.[materialIndex];
      const extension = materialDef?.extensions?.[EXTENSION_NAME] as
        | SpecularGlossinessExtension
        | undefined;

      if (!extension) {
        return null;
      }

      const diffuse = extension.diffuseFactor ?? [1, 1, 1, 1];
      materialParams.color = new Color().fromArray(diffuse);
      materialParams.opacity = diffuse[3] ?? 1;
      materialParams.metalness = 0;
      materialParams.roughness = 1 - (extension.glossinessFactor ?? 1);

      if (!extension.diffuseTexture) {
        return null;
      }

      return (parser.assignTexture as unknown as AssignTexture)(
        materialParams,
        "map",
        extension.diffuseTexture,
        SRGBColorSpace,
      );
    },
  };
}
