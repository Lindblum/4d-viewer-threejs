// The windowed camera's turns, shared by the gamepad (Gamepad.jsx) and the mouse (MouseTurns.jsx):
// the view turned where you stand (`look`), you circled round a point (`orbit`), or the shape
// swung round you (`swing`).
//
// The orbits go on over the poles: each is one rigid turn (about the camera's up, then its level
// right), and `camera.up` is ±Y, flipped as the view passes straight up or down, so the view goes
// on upside down rather than stopping. (The windowed OrbitControls, three-stdlib's, read
// `camera.up` afresh each update, so their pan and zoom go on working either way up.)
import * as THREE from 'three';

const PITCH_LIMIT = 0.05; // radians: turning in place looks no nearer straight up or down than this

const _right = new THREE.Vector3();
const _trueUp = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _target = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();

/**
 * A turn of `yaw` radians about the camera's up (+: to the left), then `pitch` about its level
 * right (+: the view tilts up), into `_q`.
 */
function turnOf(camera, yaw, pitch) {
  _q.identity();
  if (yaw) _q.setFromAxisAngle(camera.up, yaw);
  if (pitch) {
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0); // (level while camera.up is ±Y)
    if (_right.lengthSq() < 1e-8) _right.set(1, 0, 0);
    _right.normalize().applyQuaternion(_q);
    _q.premultiply(_q2.setFromAxisAngle(_right, pitch));
  }
  return _q;
}

/** `camera.up` after the camera's turned by `q`: ±Y, flipped if its own up now points down. */
function carryUp(camera, q) {
  _trueUp.set(0, 1, 0).applyQuaternion(camera.quaternion).applyQuaternion(q);
  if (Math.abs(_trueUp.y) > 1e-6) camera.up.set(0, Math.sign(_trueUp.y), 0);
}

/**
 * The view turned where it stands: `yaw` radians to the left, `pitch` up (kept short of straight
 * up and down: not an orbit), the point looked at (`controls.target`) turned about the camera.
 * The camera stays put.
 */
export function look(camera, controls, yaw, pitch) {
  const up = camera.up;
  _offset.subVectors(controls.target, camera.position);
  if (yaw) _offset.applyQuaternion(_q.setFromAxisAngle(up, yaw));
  if (pitch) {
    const angle = _offset.angleTo(up); // (from straight up, the way the view's up)
    const turned = THREE.MathUtils.clamp(angle - pitch, PITCH_LIMIT, Math.PI - PITCH_LIMIT);
    _right.crossVectors(_offset, up).normalize();
    if (_right.lengthSq() > 0) _offset.applyQuaternion(_q.setFromAxisAngle(_right, angle - turned));
  }
  controls.target.copy(camera.position).add(_offset);
}

/**
 * You circled round `center`: `yaw` radians to the left, `pitch` the view tilted up (you go down
 * under it, as a stick pushed up looks up), on over the poles. The camera and the point it looks
 * at (`controls.target`) swing round `center` together, so the view turns with you: what's at
 * `center` stays where it is in the view, not brought to its middle.
 */
export function orbit(camera, controls, center, yaw, pitch) {
  const q = turnOf(camera, yaw, pitch);
  _offset.subVectors(camera.position, center).applyQuaternion(q);
  _target.subVectors(controls.target, center).applyQuaternion(q);
  carryUp(camera, q);
  camera.position.copy(center).add(_offset);
  controls.target.copy(center).add(_target);
}

/**
 * The shape (`position`, moved) swung round the camera: `yaw` radians to the left, `pitch` up, on
 * over your head and under your feet. The view turns with it (`controls.target` swung the same
 * about the camera), so the shape stays where it is in the view and the world seems to turn.
 */
export function swing(camera, controls, position, yaw, pitch) {
  const q = turnOf(camera, yaw, pitch);
  _offset.subVectors(position, camera.position).applyQuaternion(q);
  _target.subVectors(controls.target, camera.position).applyQuaternion(q);
  carryUp(camera, q);
  position.copy(camera.position).add(_offset);
  controls.target.copy(camera.position).add(_target);
}
