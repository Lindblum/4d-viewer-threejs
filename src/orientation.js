import * as THREE from 'three';

// Which way the shape is turned in 4D: Options → Rotation's six angles, one for each pair of axes
// (each x, y, z and w: 0 to 3), the plane it turns the shape in. Any orientation is some six angles,
// so Automatic turns the shape and the sliders are read back from where that leaves it.

/** Applied in this order: through w first, then the result turned as a 3D object. */
export const ROTATION_PLANES = [
  { id: 'rotateXW', name: 'XW', axes: [0, 3] },
  { id: 'rotateYW', name: 'YW', axes: [1, 3] },
  { id: 'rotateZW', name: 'ZW', axes: [2, 3] },
  { id: 'rotateXY', name: 'XY', axes: [0, 1] },
  { id: 'rotateXZ', name: 'XZ', axes: [0, 2] },
  { id: 'rotateYZ', name: 'YZ', axes: [1, 2] },
];
export const NO_ROTATION = Object.freeze(Object.fromEntries(ROTATION_PLANES.map(({ id }) => [id, 0])));

// Automatic, as the original viewer's spin: every plane at once, all at this speed, as [axis, axis, way].
// A 3D shape turns in the xyz planes only: through w it would only be squashed.
const SPIN_SPEED = 0.1; // radians per second
const SPIN_3D = [[1, 2, 1], [0, 2, -1], [0, 1, 1]];
const SPIN_4D = [...SPIN_3D, [2, 3, -1], [1, 3, -1], [0, 3, -1]];
const FOLLOW = 15; // how quickly the shape follows a slider, smoothing its steps (per second)
const THERE = 0.01; // degrees: near enough to the sliders to go on turning

const { degToRad, radToDeg } = THREE.MathUtils;
const _plane = new THREE.Matrix4();
const _step = new THREE.Matrix4();

function planeRotation(a, b, theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const e = _plane.identity().elements; // column-major
  e[a * 4 + a] = c;
  e[b * 4 + a] = -s;
  e[a * 4 + b] = s;
  e[b * 4 + b] = c;
  return _plane;
}

/** Six angles ({ id: degrees }) as one rotation of (x, y, z, w); for a 3D shape (`flat`), the three not through w. */
export function anglesToMatrix(angles, flat = false, target = new THREE.Matrix4()) {
  target.identity();
  for (const { id, axes } of ROTATION_PLANES)
    if (!flat || axes[1] < 3) target.premultiply(planeRotation(...axes, degToRad(angles[id])));
  return target;
}

const wrap = (degrees) => degrees - 360 * Math.round(degrees / 360); // -180 to 180
const both = (sine) => {
  const a = Math.asin(THREE.MathUtils.clamp(sine, -1, 1));
  return [a, Math.PI - a];
};

/**
 * The six angles that make `matrix`: of the eight ways to (as Euler angles have two), the one
 * nearest `near`, so they run on smoothly from one frame to the next.
 */
export function matrixToAngles(matrix, near = NO_ROTATION) {
  const at = (row, column) => matrix.elements[column * 4 + row];
  let best = null;
  let least = Infinity;
  const inverse = new THREE.Matrix4();
  // the 3D turns leave w alone, so the w row is all the turns' through w
  for (const zw of both(at(3, 2)))
    for (const yw of both(at(3, 1) / (Math.cos(zw) || 1e-12))) {
      const sign = Math.sign(Math.cos(zw) * Math.cos(yw)) || 1;
      const through = { ...NO_ROTATION, rotateZW: radToDeg(zw), rotateYW: radToDeg(yw), rotateXW: radToDeg(Math.atan2(sign * at(3, 0), sign * at(3, 3))) };
      // those taken off, what's left is a 3D turn
      const m = inverse.copy(anglesToMatrix(through, false, _step)).transpose().premultiply(matrix).elements;
      for (const xz of both(-m[8])) {
        const s = Math.sign(Math.cos(xz)) || 1;
        const angles = { ...through, rotateXZ: radToDeg(xz), rotateXY: radToDeg(Math.atan2(-s * m[4], s * m[0])), rotateYZ: radToDeg(Math.atan2(-s * m[9], s * m[10])) };
        let far = 0;
        for (const id in angles) {
          angles[id] = wrap(angles[id]);
          far += wrap(angles[id] - near[id]) ** 2;
        }
        if (far < least) [best, least] = [angles, far];
      }
    }
  return best;
}

/** The shape's orientation, kept from one shape to the next. `angles`: the sliders'; `matrix`: as drawn, a moment behind a slider being moved. */
export const orientation = {
  angles: { ...NO_ROTATION },
  matrix: new THREE.Matrix4(),
  shown: { ...NO_ROTATION },
  held: false, // a slider's in hand: Automatic waits
  set(id, degrees) {
    this.angles[id] = degrees;
  },
  reset() {
    Object.assign(this.angles, NO_ROTATION);
    Object.assign(this.shown, NO_ROTATION);
  },
  /** One frame, `dt` seconds, for a 3D shape (`flat`) or a 4D one; `spinning`: Automatic. */
  advance(dt, spinning, flat) {
    const { angles, shown } = this;
    const behind = Object.keys(angles).some((id) => Math.abs(angles[id] - shown[id]) > THERE);
    const near = behind ? 1 - Math.exp(-dt * FOLLOW) : 1;
    for (const id in angles) shown[id] += (angles[id] - shown[id]) * near;
    anglesToMatrix(shown, flat, this.matrix);
    if (!spinning || behind || this.held) return;
    _spin.identity();
    for (const [a, b, way] of flat ? SPIN_3D : SPIN_4D) _spin.multiply(planeRotation(a, b, way * SPIN_SPEED * dt));
    this.matrix.premultiply(_spin);
    const next = matrixToAngles(this.matrix, flat ? { ...angles, ...NO_W } : angles);
    // (a 3D shape leaves the turns through w as they were, for the next 4D one)
    for (const { id, axes } of ROTATION_PLANES) if (!flat || axes[1] < 3) angles[id] = shown[id] = next[id];
  },
  /** The sliders' angles, to the degree. */
  rounded() {
    return Object.fromEntries(Object.entries(this.angles).map(([id, v]) => [id, Math.round(v)]));
  },
};
const _spin = new THREE.Matrix4();
const NO_W = { rotateXW: 0, rotateYW: 0, rotateZW: 0 };
