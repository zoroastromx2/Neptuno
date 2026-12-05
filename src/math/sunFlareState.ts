export interface SunFlareRuntimeState {
  screenX: number;
  screenY: number;
  inFrontOfCamera: number;
  sunVisibility: number;
  limbGrazing: number;
  fovScale: number;
}

export const sunFlareState: SunFlareRuntimeState = {
  screenX: 0.5,
  screenY: 0.5,
  inFrontOfCamera: 0,
  sunVisibility: 1,
  limbGrazing: 0,
  fovScale: 1,
};
