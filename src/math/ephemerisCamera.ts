import { Vector3 } from "three";
import type { NeptuneEphemerisEvent } from "@/data/neptuneEvents";
import {
  NEPTUNE_GROUP_QUATERNION,
} from "./neptuneConstants";
import { computeNeptuneSunDirection } from "./neptuneSeasons";
import type { TritonEclipseEvent } from "./tritonEventFinder";
import { J2000_EPOCH_MS, MS_PER_DAY } from "./simClock";

export interface CameraPresetRequest {
  position: [number, number, number];
  target: [number, number, number];
  version: number;
}

const DEG2RAD = Math.PI / 180;
const NEPTUNE_NORTH_AXIS = new Vector3(0, 1, 0)
  .applyQuaternion(NEPTUNE_GROUP_QUATERNION)
  .normalize();
const _sun = new Vector3();
const _sunward = new Vector3();
const _side = new Vector3();
const _direction = new Vector3();
const _target = new Vector3();
const _position = new Vector3();
const _outward = new Vector3();

function eventDaysSinceJ2000(
  event: NeptuneEphemerisEvent,
): number {
  return (event.epochMs - J2000_EPOCH_MS) / MS_PER_DAY;
}

export function buildEphemerisCameraPreset(
  event: NeptuneEphemerisEvent,
  version: number,
): CameraPresetRequest {
  computeNeptuneSunDirection(
    eventDaysSinceJ2000(event),
    _sun,
  );
  _sunward
    .copy(_sun)
    .addScaledVector(
      NEPTUNE_NORTH_AXIS,
      -_sun.dot(NEPTUNE_NORTH_AXIS),
    )
    .normalize();
  _side
    .crossVectors(NEPTUNE_NORTH_AXIS, _sunward)
    .normalize();

  const latitude =
    event.framing.latitudeDeg * DEG2RAD;
  const azimuth =
    event.framing.azimuthOffsetDeg * DEG2RAD;
  _direction
    .copy(_sunward)
    .multiplyScalar(
      Math.cos(latitude) * Math.cos(azimuth),
    )
    .addScaledVector(
      _side,
      Math.cos(latitude) * Math.sin(azimuth),
    )
    .addScaledVector(
      NEPTUNE_NORTH_AXIS,
      Math.sin(latitude),
    )
    .normalize();
  _target.set(...(event.framing.target ?? [0, 0, 0]));
  _position
    .copy(_target)
    .addScaledVector(
      _direction,
      event.framing.distance,
    );

  return {
    position: [_position.x, _position.y, _position.z],
    target: [_target.x, _target.y, _target.z],
    version,
  };
}

export function buildTritonShadowCameraPreset(
  event: TritonEclipseEvent,
  version: number,
): CameraPresetRequest {
  _target.set(...event.shadowHitWorld);
  _outward.copy(_target).normalize();
  _sun.set(...event.sunDirAtMid);
  _side
    .crossVectors(_outward, _sun)
    .normalize();
  _position
    .copy(_target)
    .addScaledVector(_outward, 22)
    .addScaledVector(_side, 60)
    .addScaledVector(_sun, 8);

  return {
    position: [_position.x, _position.y, _position.z],
    target: [_target.x, _target.y, _target.z],
    version,
  };
}
