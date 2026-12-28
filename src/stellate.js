import { Vector4 } from 'three';

const EPSILON = 1e-6;

const minus = (a, b) => a.clone().sub(b);
const isNear = (a, b) => minus(a, b).lengthSq() < EPSILON;
const sum = (points) => points.reduce((total, p) => total.add(p), new Vector4(0, 0, 0, 0));

/**
 * Turns a regular polytope into its first stellation, in place. Its facets (a 3D
 * shape's faces, a 4D one's cells) are run on in their own planes until they meet
 * again, which puts a point, its apex, over each facet:
 *   octahedron   two tetrahedra (the stella octangula)
 *   dodecahedron the small stellated dodecahedron {5/2,5}
 *   icosahedron  the small triambic icosahedron
 *   16-cell      two tesseracts: every tetrahedron becomes a cube
 *   24-cell      three 16-cells: every octahedron becomes a stellated octahedron
 *   120-cell     the small stellated 120-cell {5/2,5,3}: every dodecahedron becomes a stellated one
 *   600-cell     every tetrahedron gets a point on each of its faces
 * (A tetrahedron's, cube's, 5-cell's or tesseract's never meet again: they have none.)
 *
 * Besides the usual lists, sets:
 *   innerPoints: old corners that sides only pass through, so not vertices now
 *   parts: each face cut along its concave edges (the old shape's edges, where it meets
 *     others in a valley) into polygons, as indices into [...verts, ...innerPoints]
 *   creases: those concave edges, less any that lie along `edges`, as pairs of the same
 *   hullFaces: triangles in every side of its convex hull
 */
export function stellate(poly) {
  const flat = poly.dimension === 3;
  const corners = poly.verts;
  const oldFaces = poly.faces;
  const facets = flat ? poly.faces : poly.cellFaces.map((faces) => [...new Set(faces.flatMap((f) => poly.faces[f]))]);
  const apexes = findApexes(facets.map((facet) => facet.map((v) => corners[v])));

  // Points, for now: the corners, then each facet's apex
  const points = [...corners, ...apexes];
  const apex = (facet) => corners.length + facet;
  const facesAt = new Map(); // each old edge's faces
  const edgeKey = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  poly.faces.forEach((face, f) =>
    face.forEach((a, i) => {
      const key = edgeKey(a, face[(i + 1) % face.length]);
      facesAt.set(key, [...(facesAt.get(key) ?? []), f]);
    }),
  );
  const cellsOf = poly.faces.map(() => []);
  poly.cellFaces.forEach((faces, c) => faces.forEach((f) => cellsOf[f].push(c)));

  let outlines = [];
  const cellsRound = facesAt.values().next().value.length; // at each edge (in 3D: the 2 faces)
  if (flat || cellsRound === 3) {
    // Each face grows in its own plane, a tip beyond each side: the apex of the
    // facet across that side (in 4D, the one of the three there it doesn't bound)
    outlines = poly.faces.map((face, f) =>
      face.flatMap((a, i) => {
        const around = facesAt.get(edgeKey(a, face[(i + 1) % face.length]));
        const across = flat ? around.find((g) => g !== f) : around.flatMap((g) => cellsOf[g]).find((c) => !cellsOf[f].includes(c));
        return [a, apex(across)];
      }),
    );
  } else {
    // New faces, where two cells with one other between them at an edge meet: the
    // edge and the apex of the one between (with four round it, on both sides: a square)
    poly.cellFaces = poly.cellFaces.map(() => []);
    for (const [key, around] of facesAt) {
      const [a, b] = key.split(',').map(Number);
      for (const between of new Set(around.flatMap((f) => cellsOf[f]))) {
        const pair = around.filter((f) => cellsOf[f].includes(between)).map((f) => cellsOf[f].find((c) => c !== between));
        const opposite = around.flatMap((f) => cellsOf[f]).find((c) => c !== between && !pair.includes(c));
        if (cellsRound === 4 && opposite < between) continue; // made already, from the other side
        for (const c of pair) poly.cellFaces[c].push(outlines.length);
        outlines.push(cellsRound === 4 ? [a, apex(between), b, apex(opposite)] : [a, b, apex(between)]);
      }
    }
  }

  // Where a side runs straight on through an old corner to another tip, that corner's no vertex
  const isTip = (i) => i >= corners.length;
  const runsOnTo = (outline, tip, corner) =>
    outline.find((other) => {
      if (!isTip(other) || other === tip) return false;
      const u = minus(points[corner], points[tip]).normalize();
      return isNear(u, minus(points[other], points[corner]).normalize());
    });
  const [first] = outlines;
  const crossing = isTip(first[1]) && runsOnTo(first, first[1], first[2]) !== undefined;

  const edges = new Map();
  for (const outline of outlines)
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const ends = !crossing ? [a, b] : isTip(a) ? [a, runsOnTo(outline, a, b)] : [b, runsOnTo(outline, b, a)];
      edges.set(edgeKey(...ends), ends);
    });

  // The old edges are the concave ones. (A pentagon's sides run on past its corners, so
  // they're part of the new edges already; a triangle's only cross those, or don't touch them.)
  const alongEdges = oldFaces[0].length === 5;
  const creases = alongEdges ? [] : [...facesAt.keys()].filter((key) => !edges.has(key)).map((key) => key.split(',').map(Number));
  const cut = (outline) => {
    if (outline.length === 3) return [outline];
    const n = outline.length;
    const tips = outline.flatMap((tip, i) => (isTip(tip) ? [[outline[(i + n - 1) % n], tip, outline[(i + 1) % n]]] : []));
    const core = outline.filter((i) => !isTip(i)); // (a square's is only its diagonal)
    return core.length > 2 ? [core, ...tips] : tips;
  };

  // Vertices first, then the inner points
  const renumber = (i) => (!crossing ? i : isTip(i) ? i - corners.length : i + apexes.length);
  poly.verts = crossing ? apexes : points;
  poly.innerPoints = crossing ? corners : [];
  poly.parts = outlines.map((outline) => cut(outline).map((part) => part.map(renumber)));
  poly.creases = creases.map((ends) => ends.map(renumber));
  poly.faces = outlines.map((outline) => outline.filter((i) => !crossing || isTip(i)).map(renumber));
  poly.edges = [...edges.values()].map((ends) => ends.map(renumber));

  if (flat) poly.hullFaces = outerTriangles(poly.verts);
  else if (cellsRound <= 4) poly.hullFaces = nearestTriangles(poly.verts); // a 24-cell or 600-cell
  else {
    // the 600-cell's: over each old face, its two apexes with each of its sides
    const over = [...facesAt].flatMap(([key, around]) => {
      const ends = key.split(',').map(Number);
      return [...new Set(around.flatMap((f) => cellsOf[f]))].map((c) => [...ends, apex(c)]);
    });
    const between = cellsOf.flatMap(([c, d], f) => oldFaces[f].map((v) => [v, apex(c), apex(d)]));
    poly.hullFaces = [...over, ...between];
  }
}

/** The point over each facet (its corners given) where the planes of those beside it meet. */
function findApexes(facets) {
  const centers = facets.map((facet) => sum(facet).divideScalar(facet.length));
  // the facets beside the first are those whose centres are nearest: by symmetry its
  // apex is straight out from its centre, as far as any one of their planes
  const inradiusSq = centers[0].lengthSq();
  const beside = Math.max(...centers.slice(1).map((c) => c.dot(centers[0])));
  return centers.map((c) => c.clone().multiplyScalar(inradiusSq / beside));
}

/** Every three points that are all nearest neighbours of one another. */
function nearestTriangles(points) {
  const nearest = Math.min(...points.slice(1).map((p) => minus(p, points[0]).lengthSq()));
  const near = points.map((p) => points.map((q) => p !== q && minus(p, q).lengthSq() < nearest + EPSILON));
  return triples(points.length, (a, b) => near[a][b]);
}

/** Every three of a 3D shape's points with all the rest on one side of their plane. */
function outerTriangles(points) {
  return triples(points.length).filter(([a, b, c]) => {
    const [u, v] = [minus(points[b], points[a]), minus(points[c], points[a])];
    const normal = new Vector4(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x, 0);
    const sides = points.map((p) => normal.dot(minus(p, points[a])));
    return normal.lengthSq() > EPSILON && (sides.every((d) => d < EPSILON) || sides.every((d) => d > -EPSILON));
  });
}

/** Every a < b < c under `count`, each two of which `joined` allows. */
function triples(count, joined = () => true) {
  const found = [];
  for (let a = 0; a < count; a++)
    for (let b = a + 1; b < count; b++)
      if (joined(a, b)) for (let c = b + 1; c < count; c++) if (joined(a, c) && joined(b, c)) found.push([a, b, c]);
  return found;
}
