import * as THREE from 'three';
import { Polytope } from './polytope.js';
import { stellate } from './stellate.js';
import { cellColors } from './cellColors.js';
import { anatomy, truncate } from './truncate.js';

// `flat`: 3D, so there's no turning it through w. In the menu's order (3D Shape, then 4D Shape), as the arrow keys go
export const SHAPES = [
  // `base`: a first stellation, made from the shape it names (stellate.js); 2{3,3} is two tetrahedra
  { id: '33', name: 'Tetrahedron', schlafli: '{3,3}', flat: true },
  { id: '34', name: 'Octahedron', schlafli: '{3,4}', flat: true },
  { id: '43', name: 'Cube', schlafli: '{4,3}', flat: true },
  { id: '35', name: 'Icosahedron', schlafli: '{3,5}', flat: true },
  { id: '53', name: 'Dodecahedron', schlafli: '{5,3}', flat: true },
  { id: 'stellated34', base: '34', name: 'Stellated Octahedron', schlafli: '2{3,3}', flat: true },
  { id: 'stellated35', base: '35', name: 'Stellated Icosahedron', flat: true }, // not regular: no symbol
  { id: 'stellated53', base: '53', name: 'Stellated Dodecahedron', schlafli: '{5/2,5}', flat: true },
  { id: '333', name: '5-cell', schlafli: '{3,3,3}' },
  { id: '334', name: '16-cell', schlafli: '{3,3,4}' },
  { id: '343', name: '24-cell', schlafli: '{3,4,3}' },
  { id: '433', name: 'Tesseract', schlafli: '{4,3,3}' },
  { id: '335', name: '600-cell', schlafli: '{3,3,5}' },
  { id: '533', name: '120-cell', schlafli: '{5,3,3}' },
  { id: 'stellated334', base: '334', name: 'Stellated 16-cell', schlafli: '2{4,3,3}' },
  { id: 'stellated343', base: '343', name: 'Stellated 24-cell', schlafli: '3{3,3,4}' },
  { id: 'stellated335', base: '335', name: 'Stellated 600-cell' },
  { id: 'stellated533', base: '533', name: 'Stellated 120-cell', schlafli: '{5/2,5,3}' },
];

export const DEFAULT_SHAPE_INDEX = SHAPES.findIndex(({ id }) => id === '433'); // the tesseract

/**
 * Builds render buffers for a polytope. Every face (or each part of a
 * stellation's that shows) is fanned into triangles around its centre, once per cell it
 * bounds, and tinted by that cell (see setColors). Positions are projected to 3D
 * by dropping w.
 */
const HULL_EPSILON = 1e-6;
// W Brightness, at the ends of w: how much brighter the color gets (and a little paler, or a pure
// one couldn't), and how much of it goes
const W_BRIGHTEN = 1.2;
const W_PALER = 0.12;
const W_DARKEN = 0.95;

let regular = null; // the last shape's, kept: Truncate's slider asks for it again at each step

/** What a shape's made from, whatever's cut off it: the regular polytope, its colors, how big it's drawn. */
function regularShape(index) {
  if (regular?.index === index) return regular;
  const shape = SHAPES[index];
  const poly = new Polytope();
  poly[`initPoly${shape.base ?? shape.id}`]();
  const whole = { ...poly };
  if (shape.base) stellate(whole);
  const flat = poly.dimension === 3;
  const parts = anatomy(poly);
  const [corners] = parts.centers;
  let colors = null;
  regular = {
    index,
    poly,
    whole,
    anatomy: parts,
    // the farthest vertex: a stellation's aren't always all as far out
    size: Math.max(...whole.verts.map((v) => v.length())),
    // [faces, edges], uncut and cut all the way
    density: [
      [whole.faces.length, whole.edges.length + (whole.creases?.length ?? 0)],
      shape.base ? [poly.faces.length, poly.edges.length] : flat ? [corners.length, poly.edges.length] : [poly.edges.length, poly.faces.length],
    ],
    /** A color for each cell (each face, in 3D), then each corner's cut; Random's stay till the mode or the shape changes. */
    colors(mode) {
      if (colors?.mode !== mode) colors = { mode, list: [...cellColors(flat ? parts.centers[2] : poly.cellCenters, mode), ...cellColors(corners, mode)] };
      return colors.list;
    },
  };
  return regular;
}

/** `truncation`: 0 to 1, how much is cut off its corners (truncate.js). */
export function buildPolytope(index, truncation = 0, radius = 1) {
  const shape = SHAPES[index];
  const base = regularShape(index);
  const flat = base.poly.dimension === 3;
  let poly = base.whole;
  if (truncation >= 1 && shape.base) poly = base.poly;
  else if (truncation > 0 && shape.base) stellate((poly = { ...base.poly }), truncation);
  else if (truncation > 0) poly = truncate(base.anatomy, truncation);
  // each cell's faces; a lone 3D cell has no direction of its own, so there it's each face by itself, to be tinted so
  const facetFaces = poly.facetFaces ?? (flat ? base.poly.faces.map((_, f) => [f, ...(poly.capsOf?.[f] ?? [])]) : poly.cellFaces);
  // a stellation's faces come in parts, cut along its concave edges, some of whose ends aren't vertices
  const { innerPoints = [], parts = poly.faces.map((face) => [face]), creases = [], hullFaces = poly.faces } = poly;

  const nVerts = poly.verts.length;
  const scale = radius / base.size; // (cut, it's as much smaller as is cut off)
  // 4D rest positions: vertices, then a stellation's inner points, then the centre of each face's parts
  const corners = [...poly.verts, ...innerPoints];
  const partCenters = [];
  const fans = parts.map((polygons) =>
    polygons.map((polygon) => {
      // (from zero: a bare Vector4() has w = 1)
      partCenters.push(polygon.reduce((sum, v) => sum.add(corners[v]), new THREE.Vector4(0, 0, 0, 0)).divideScalar(polygon.length));
      return { center: corners.length + partCenters.length - 1, polygon };
    }),
  );
  const rest = [...corners, ...partCenters].map((v) => v.clone().multiplyScalar(scale));

  const source = [];
  const tints = []; // each corner's cell (its face, in 3D), whose color it takes
  const uvs = [];
  facetFaces.forEach((faces, c) => {
    for (const f of faces) {
      for (const { center, polygon } of fans[f])
        for (let q = 0; q < polygon.length; q++) {
          source.push(center, polygon[q], polygon[(q + 1) % polygon.length]);
          // centre at v=0, rim at v=1: the alpha map brightens toward the edges
          uvs.push(0, 0, 0, 1, 1, 1);
          tints.push(c, c, c);
        }
    }
  });

  const faceGeometry = new THREE.BufferGeometry();
  const facePositions = new THREE.BufferAttribute(new Float32Array(source.length * 3), 3);
  facePositions.setUsage(THREE.DynamicDrawUsage);
  faceGeometry.setAttribute('position', facePositions);
  const faceColors = new THREE.BufferAttribute(new Float32Array(source.length * 3), 3);
  faceGeometry.setAttribute('color', faceColors);
  faceGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  faceGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);

  const current = rest.map((v) => v.clone());
  // The 3D shape is the convex hull of the projected vertices. Each side of
  // that hull lies in the plane of some projected 2D face (a cell seen
  // edge-on still has faces in its plane), so the hull is the set of face
  // planes with every vertex on one side. Rebuilt on demand after a rotation.
  // (A star's own faces cut through it: it brings its hull's, hullFaces.)
  const hullPlanes = [];
  let hullStale = true;
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _c = new THREE.Vector3();

  function rebuildHull() {
    hullPlanes.length = 0;
    for (const face of hullFaces) {
      _a.copy(current[face[0]]);
      _b.copy(current[face[1]]).sub(_a);
      _c.copy(current[face[2]]).sub(_a);
      const normal = _b.cross(_c);
      if (normal.lengthSq() < 1e-12) continue; // face seen edge-on
      normal.normalize();
      const offset = normal.dot(_a);
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < nVerts && (min >= -HULL_EPSILON || max <= HULL_EPSILON); i++) {
        // stops once vertices lie on both sides: an inner face, as most are
        const d = normal.x * current[i].x + normal.y * current[i].y + normal.z * current[i].z - offset;
        min = Math.min(min, d);
        max = Math.max(max, d);
      }
      // a supporting plane: keep it facing outward
      if (max <= HULL_EPSILON) hullPlanes.push(new THREE.Plane(normal.clone().negate(), offset));
      else if (min >= -HULL_EPSILON) hullPlanes.push(new THREE.Plane(normal.clone(), -offset));
    }
  }

  function writePositions() {
    const fp = facePositions.array;
    for (let i = 0; i < source.length; i++) {
      const v = current[source[i]];
      fp[i * 3] = v.x;
      fp[i * 3 + 1] = v.y;
      fp[i * 3 + 2] = v.z;
    }
    facePositions.needsUpdate = true;
  }
  writePositions();

  // each corner's color as its cell has it; W Brightness (`shaded`) then goes by its w, each frame
  const plain = new Float32Array(source.length * 3);
  const reach = Math.max(...poly.verts.map((v) => v.length())) * scale; // the farthest w can be
  let shaded = false;

  function setColors(mode, byW = false) {
    const colors = base.colors(mode);
    tints.forEach((tint, i) => colors[tint].toArray(plain, i * 3));
    shaded = byW && !flat;
    if (shaded) shade();
    else faceColors.array.set(plain);
    faceColors.needsUpdate = true;
  }

  /** Brighter toward +w, darker toward -w, as it is at w = 0. */
  function shade() {
    const out = faceColors.array;
    for (let i = 0; i < source.length; i++) {
      const w = current[source[i]].w / reach;
      const k = w < 0 ? 1 + W_DARKEN * w : 1 + W_BRIGHTEN * w;
      const white = w < 0 ? 0 : W_PALER * w;
      for (let j = i * 3; j < i * 3 + 3; j++) out[j] = Math.min(1, plain[j] * k + white);
    }
    faceColors.needsUpdate = true;
  }

  // (evenly from the uncut shape's to the last one's, so nothing jumps as the slider moves)
  const [faceDensity, edgeDensity] = base.density[0].map((n, i) => n * (base.density[1][i] / n) ** truncation);

  return {
    shape,
    dimension: base.poly.dimension,
    counts: {
      vertices: nVerts,
      edges: poly.edges.length,
      faces: poly.faces.length,
      cells: flat ? null : facetFaces.filter((faces) => faces.length).length,
    },
    // denser polytopes get fainter faces so the interior stays readable
    faceOpacity: Math.min(1, 3 / Math.sqrt(faceDensity)),
    edgeDensity,
    faceGeometry,
    radius,
    /** Edges as vertex index pairs (a stellation's concave ones too), and each vertex's projected position (x, y, z; w is dropped). */
    edges: [...poly.edges, ...creases],
    vertexCount: nVerts,
    vertex: (i) => current[i],
    /** Colors the cells: one of COLOR_MODES (cellColors.js), and whether they're brighter or darker by w. They've none till it's called. */
    setColors,
    /** Turns the shape to `rotation`, a 4x4 matrix acting on (x, y, z, w) (orientation.js). */
    turnTo(rotation) {
      // rotate from the rest pose each frame so vertices never accumulate drift
      for (let i = 0; i < rest.length; i++) current[i].copy(rest[i]).applyMatrix4(rotation);
      writePositions();
      if (shaded) shade();
      hullStale = true;
    },
    /** Whether `point` (in the polytope's own space) is inside the shape as drawn. */
    containsPoint(point) {
      if (point.lengthSq() > radius * radius + HULL_EPSILON) return false; // outside the circumsphere
      if (hullStale) {
        rebuildHull();
        hullStale = false;
      }
      // THREE.Plane distance is positive on the side its normal points to, the inside
      return hullPlanes.every((plane) => plane.distanceToPoint(point) >= -HULL_EPSILON);
    },
    dispose() {
      faceGeometry.dispose();
    },
  };
}
