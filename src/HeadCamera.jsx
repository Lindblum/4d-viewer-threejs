import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { HeadTracker } from './eye/head.js';
import { turnCamera } from './eye/turnCamera.js';

// Controls → Head Tracking and Head Turning (eye/: threejs-ui's, unchanged), on the windowed camera.
// Head Tracking leans the camera by the head's offset from home, on top of where the orbit controls, the mouse
// and the gyro have it. Those work from the camera's own place, so whatever moves the camera does it inside
// `unleaned`, Head Turning's layer on its orientation off too (the orbit controls' update is wrapped here); everything else sees the camera as it's drawn.

const _lean = new THREE.Vector3(); // on camera.position now, while `leaning`
const _facing = new THREE.Quaternion(); // the camera's own, under Head Turning's layer, while `leaning`
const _turn = { yaw: 0, pitch: 0 };
let leaning = false;
let wantHome = false;

/** Runs `move()` with `camera` where its controls have it, the lean and the turn put back after. */
export function unleaned(camera, move) {
  if (!leaning) return move();
  straighten(camera);
  try {
    return move();
  } finally {
    camera.position.add(_lean);
    _facing.copy(camera.quaternion);
    turnCamera(camera, _turn);
    leaning = true;
  }
}

function straighten(camera) {
  if (leaning) {
    camera.position.sub(_lean);
    camera.quaternion.copy(_facing);
  }
  leaning = false;
}

/** Where the head is now becomes home (R3, where the app has it free). */
export const recentreHead = () => (wantHome = true);

/** `tracking`: useCameraTracking's; `settings`: App's (eye/options.js's among them); `enabled`: windowed. */
export function HeadCamera({ tracking, settings, enabled }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  if (import.meta.env.DEV) Object.assign(window, { __camera: camera, __controls: controls }); // (for tests)
  const head = useRef(null);
  head.current ??= new HeadTracker();
  const { tracker, home } = tracking;
  const tracks = enabled && tracking.headTracking;
  const turns = enabled && tracking.headTurning;
  useEffect(() => head.current.setHome(home), [home]);
  useEffect(() => head.current.setSmoothing(settings.headSmoothing, settings.eyeSmoothing), [settings.headSmoothing, settings.eyeSmoothing]);
  useEffect(() => {
    if (!tracks && !turns) head.current.reset();
  }, [tracks, turns]);
  useEffect(() => () => straighten(camera), [camera, enabled]);
  // (the orbit controls also move the camera as the pointer does, between frames)
  useEffect(() => {
    if (!controls?.update) return undefined;
    const { update } = controls;
    controls.update = (...args) => unleaned(camera, () => update(...args));
    return () => {
      controls.update = update;
    };
  }, [camera, controls]);

  // (the orbit controls' own frame, at -1, falls between these two)
  useFrame(() => straighten(camera), -2);
  useFrame((_, delta) => {
    const again = wantHome;
    wantHome = false;
    if (!tracks && !turns) return;
    const dt = Math.min(delta, 0.1);
    if (again) head.current.recenter();
    head.current.read(tracker.latest);
    const offset = tracks ? head.current.offset(dt) : null;
    const turn = turns ? head.current.turning(dt, settings.turnMultiplier) : null;
    if (!offset && !turn) return;
    _facing.copy(camera.quaternion);
    Object.assign(_turn, turn ?? { yaw: 0, pitch: 0 });
    if (!offset) _lean.set(0, 0, 0);
    else _lean.set(offset.x, offset.y, offset.z).multiplyScalar(0.01 * settings.headParallax).applyQuaternion(camera.quaternion);
    camera.position.add(_lean);
    turnCamera(camera, _turn);
    leaning = true;
  }, -0.5);
  return null;
}
