import * as THREE from 'three';
import { Polytope } from './polytope.js';
import { stellate } from './stellate.js';
import { cellColors } from './cellColors.js';

// `flat`: 3D, so there's no turning it through w
export const SHAPES = [
  { id: '33', name: 'Tetrahedron', schlafli: '{3,3}', flat: true },
  { id: '34', name: 'Octahedron', schlafli: '{3,4}', flat: true },
  { id: '43', name: 'Cube', schlafli: '{4,3}', flat: true },
  { id: '35', name: 'Icosahedron', schlafli: '{3,5}', flat: true },
  { id: '53', name: 'Dodecahedron', schlafli: '{5,3}', flat: true },
  { id: '333', name: '5-cell', schlafli: '{3,3,3}' },
  { id: '334', name: '16-cell', schlafli: '{3,3,4}' },
  { id: '343', name: '24-cell', schlafli: '{3,4,3}' },
  { id: '433', name: 'Tesseract', schlafli: '{4,3,3}' },
  { id: '335', name: '600-cell', schlafli: '{3,3,5}' },
  { id: '533', name: '120-cell', schlafli: '{5,3,3}' },
  // first stellations, each made from the shape `base` names (stellate.js); 2{3,3} is two tetrahedra
  { id: 'stellated34', base: '34', name: 'Stellated Octahedron', schlafli: '2{3,3}', flat: true },
  { id: 'stellated35', base: '35', name: 'Stellated Icosahedron', flat: true }, // not regular: no symbol
  { id: 'stellated53', base: '53', name: 'Stellated Dodecahedron', schlafli: '{5/2,5}', flat: true },
  { id: 'stellated334', base: '334', name: 'Stellated 16-cell', schlafli: '2{4,3,3}' },
  { id: 'stellated343', base: '343', name: 'Stellated 24-cell', schlafli: '3{3,3,4}' },
  { id: 'stellated335', base: '335', name: 'Stellated 600-cell' },
  { id: 'stellated533', base: '533', name: 'Stellated 120-cell', schlafli: '{5/2,5,3}' },
];

export const DEFAULT_SHAPE_INDEX = 8;

/**
 * Builds render buffers for a polytope. Every face (or each part of a
 * stellation's) is fanned into triangles around its centre, once per cell it
 * bounds, and tinted by that cell (see setColors). Positions are projected to 3D
 * by dropping w.
 */
const HULL_EPSILON = 1e-6;

export function buildPolytope(index, radius = 1) {
  const shape = SHAPES[index];
  const poly = new Polytope();
  poly[`initPoly${shape.base ?? shape.id}`]();
  if (shape.base) stellate(poly);
  // a stellation's faces come in parts, cut along its concave edges, some of whose ends aren't vertices
  const { innerPoints = [], parts = poly.faces.map((face) => [face]), creases = [], hullFaces = poly.faces } = poly;

  const nVerts = poly.verts.length;
  const faceCenters = poly.faces.map((face) =>
    // start from zero: a bare Vector4() has w = 1
    face.reduce((sum, v) => sum.add(poly.verts[v]), new THREE.Vector4(0, 0, 0, 0)).divideScalar(face.length),
  );
  // the farthest vertex: a stellation's aren't always all as far out
  const scale = radius / Math.max(...poly.verts.map((v) => v.length()));
  // 4D rest positions: vertices, then a stellation's inner points, then the centre of each face's parts
  const corners = [...poly.verts, ...innerPoints];
  const partCenters = [];
  const fans = parts.map((polygons) =>
    polygons.map((polygon) => {
      partCenters.push(polygon.reduce((sum, v) => sum.add(corners[v]), new THREE.Vector4(0, 0, 0, 0)).divideScalar(polygon.length));
      return { center: corners.length + partCenters.length - 1, polygon };
    }),
  );
  const rest = [...corners, ...partCenters].map((v) => v.clone().multiplyScalar(scale));

  const singleCell = poly.cellFaces.length === 1;
  const source = [];
  const tints = []; // each corner's cell (its face, in 3D), whose color it takes
  const uvs = [];
  poly.cellFaces.forEach((cellFaces, c) => {
    for (const f of cellFaces) {
      for (const { center, polygon } of fans[f])
        for (let q = 0; q < polygon.length; q++) {
          source.push(center, polygon[q], polygon[(q + 1) % polygon.length]);
          // centre at v=0, rim at v=1: the alpha map brightens toward the edges
          uvs.push(0, 0, 0, 1, 1, 1);
          // a lone 3D cell has no direction of its own, so tint by face instead
          for (let k = 0; k < 3; k++) tints.push(singleCell ? f : c);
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

  function setColors(mode) {
    const colors = cellColors(singleCell ? faceCenters : poly.cellCenters, mode);
    tints.forEach((tint, i) => colors[tint].toArray(faceColors.array, i * 3));
    faceColors.needsUpdate = true;
  }
  setColors('spectral');

  return {
    shape,
    dimension: poly.dimension,
    counts: {
      vertices: nVerts,
      edges: poly.edges.length,
      faces: poly.faces.length,
      cells: poly.dimension >= 4 ? poly.cellFaces.length : null,
    },
    // denser polytopes get fainter faces so the interior stays readable
    faceOpacity: Math.min(1, 3 / Math.sqrt(poly.faces.length)),
    faceGeometry,
    radius,
    /** Edges as vertex index pairs (a stellation's concave ones too), and each vertex's projected position (x, y, z; w is dropped). */
    edges: [...poly.edges, ...creases],
    vertexCount: nVerts,
    vertex: (i) => current[i],
    /** Colors the cells: one of COLOR_MODES (cellColors.js). */
    setColors,
    /** Turns the shape to `rotation`, a 4x4 matrix acting on (x, y, z, w) (orientation.js). */
    turnTo(rotation) {
      // rotate from the rest pose each frame so vertices never accumulate drift
      for (let i = 0; i < rest.length; i++) current[i].copy(rest[i]).applyMatrix4(rotation);
      writePositions();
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
