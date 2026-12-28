import * as THREE from 'three';

// Options → Color: how the cells (a 3D shape's faces) are told apart.
//   Spectral: by the way each faces, so neighbours are alike.
//   Paired: the same for a cell and the one parallel to it on the far side:
//   half as many colors. (A tetrahedron's and 5-cell's have none: as Spectral.)
//   Random: each its own, new each time it's chosen or the shape changes.

export const COLOR_MODES = ['spectral', 'paired', 'random'];
export const COLOR_LABELS = { spectral: 'Spectral', paired: 'Paired', random: 'Random' };

const TIE = 1e-6;
const WHITE = new THREE.Color(1, 1, 1);
const AXIS = new THREE.Vector3(1, 1, 1).normalize(); // Paired's hues go round this
const ACROSS = new THREE.Vector3(1, -1, 0).normalize();
const UP = new THREE.Vector3().crossVectors(AXIS, ACROSS);
const ASKEW = new THREE.Vector3(-0.25, -0.93, -0.26); // (chosen to keep the 16-, 24- and 120-cell's colors apart)
const SHADE = 0.4;

function spectral({ x, y, z }) {
  const d = new THREE.Vector3(x, y, z);
  if (d.lengthSq() > 1e-12) d.normalize();
  return new THREE.Color().setRGB((d.x + 1) / 2, (d.y + 1) / 2, (d.z + 1) / 2, THREE.SRGBColorSpace);
}

/**
 * The same for `direction` and its opposite, with no seam between: twice round the hues
 * for once round AXIS, paler toward it. In 4D, paler toward ±w too, and cells one above
 * another along w (drawn in the same place, not opposite) are a shade apart in hue.
 */
function paired(direction) {
  const { x, y, z, w } = direction.clone().normalize();
  const d = new THREE.Vector3(x, y, z);
  const shift = SHADE * w * d.dot(ASKEW); // (both turn over in the opposite one: no change)
  const outward = d.length();
  if (outward > TIE) d.divideScalar(outward);
  const along = Math.abs(d.dot(AXIS));
  const turn = Math.atan2(d.dot(UP), d.dot(ACROSS)) / Math.PI; // (a half turn is 1: every hue)
  return new THREE.Color()
    .setHSL(THREE.MathUtils.euclideanModulo(turn + shift, 1), 0.85, 0.5 + 0.33 * along ** 2, THREE.SRGBColorSpace)
    .lerp(WHITE, 0.6 * w ** 4);
}

const random = () => new THREE.Color().setHSL(Math.random(), 0.6 + 0.4 * Math.random(), 0.4 + 0.3 * Math.random(), THREE.SRGBColorSpace);

/** A color for each of `directions` (from the middle to each cell, Vector4s; or to each face in 3D). */
export function cellColors(directions, mode) {
  if (mode === 'random') return directions.map(random);
  // (every shape here has all its cells in opposite pairs, or none)
  const [first] = directions;
  const pairs = directions.some((d) => d.clone().add(first).lengthSq() < TIE * first.lengthSq());
  if (mode !== 'paired' || !pairs) return directions.map(spectral);
  return directions.map(paired);
}
