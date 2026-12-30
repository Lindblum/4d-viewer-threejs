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
 *     others in a valley) into polygons, as indices into [...verts, ...innerPoints]. Its middle,
 *     hidden under the point over it, is left out: glowing along the same valleys, it put its color
 *     on the far side of each, and both sides looked alike
 *   creases: those concave edges, less any that lie along `edges`, as pairs of the same
 *   hullFaces: triangles in every side of its convex hull
 *
 * `cut` (0 to 1, not 1 itself: that's the old shape again) has every tip cut off (Options → Truncate),
 * parallel to the facet beneath it and that share of the way down to it.
 */
export function stellate(poly, cut = 0) {
  const flat = poly.dimension === 3;
  const corners = poly.verts;
  const oldFaces = poly.faces;
  const oldCellFaces = poly.cellFaces;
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
      edges.set(edgeKey(...ends), { ends, outline });
    });

  // The old edges are the concave ones. (A pentagon's sides run on past its corners, so
  // they're part of the new edges already; a triangle's only cross those, or don't touch them.)
  const alongEdges = oldFaces[0].length === 5;
  const creases = alongEdges ? [] : [...facesAt.keys()].filter((key) => !edges.has(key)).map((key) => key.split(',').map(Number));
  const cutUp = (outline) => {
    if (outline.length === 3) return [outline];
    const n = outline.length;
    return outline.flatMap((tip, i) => (isTip(tip) ? [[outline[(i + n - 1) % n], tip, outline[(i + 1) % n]]] : []));
  };

  if (cut > 0) return truncateTips();

  // Vertices first, then the inner points
  const renumber = (i) => (!crossing ? i : isTip(i) ? i - corners.length : i + apexes.length);
  poly.verts = crossing ? apexes : points;
  poly.innerPoints = crossing ? corners : [];
  poly.parts = outlines.map((outline) => cutUp(outline).map((part) => part.map(renumber)));
  poly.creases = creases.map((ends) => ends.map(renumber));
  poly.faces = outlines.map((outline) => outline.filter((i) => !crossing || isTip(i)).map(renumber));
  poly.edges = [...edges.values()].map(({ ends }) => ends.map(renumber));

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

  /** The same with its tips cut off: a point down each side of each, and a small copy of its facet across them. */
  function truncateTips() {
    const cuts = [];
    const cutIds = facets.map((facet, f) => new Map(facet.map((v) => [v, cuts.push(apexes[f].clone().lerp(corners[v], cut)) - 1])));
    const cutAt = (tip, corner) => cutIds[tip - corners.length].get(corner);
    const corner = (v) => cuts.length + v;
    const blunt = (outline) =>
      outline.flatMap((v, i) => (isTip(v) ? [cutAt(v, outline.at(i - 1)), cutAt(v, outline[(i + 1) % outline.length])] : [corner(v)]));
    // an edge's end, cut back toward its other: the point on the side of the tip that runs that way
    const cutBack = (end, other, outline) => {
      if (!isTip(end)) return corner(end);
      const way = minus(points[other], points[end]).normalize();
      const i = outline.indexOf(end);
      const beside = [outline.at(i - 1), outline[(i + 1) % outline.length]];
      return cutAt(end, beside.find((v) => isNear(minus(points[v], points[end]).normalize(), way)));
    };

    poly.verts = crossing ? cuts : [...cuts, ...corners];
    poly.innerPoints = crossing ? corners : [];
    poly.parts = outlines.map((outline) => cutUp(outline).map(blunt));
    poly.creases = creases.map((ends) => ends.map(corner));
    poly.edges = [...edges.values()].map(({ ends: [a, b], outline }) => [cutBack(a, b, outline), cutBack(b, a, outline)]);
    poly.faces = outlines.map(blunt);
    poly.cellFaces = flat ? poly.cellFaces : poly.cellFaces.map((faces) => [...faces]);
    poly.capsOf = facets.map(() => []); // (in 3D: each face's)
    const addCap = (facet, face) => {
      const cap = oldFaces[face].map((v) => cutIds[facet].get(v));
      poly.parts.push([cap]);
      return poly.faces.push(cap) - 1;
    };
    if (flat) facets.forEach((_, f) => poly.capsOf[f].push(addCap(f, f)));
    else
      cellsOf.forEach((pair, f) => {
        // a copy of the cell, each of its faces the end of a spike of the cell across it
        for (const c of pair) {
          const cap = addCap(c, f);
          for (const d of pair) poly.cellFaces[d].push(cap);
        }
      });

    // Its hull: the cuts, a side over each old corner, and what joins them over the old edges
    poly.hullFaces = poly.faces.slice(outlines.length);
    for (const [key, around] of facesAt) {
      const [a, b] = key.split(',').map(Number);
      const facetsRound = [...new Set(flat ? around : around.flatMap((f) => cellsOf[f]))];
      for (const pair of flat ? [around] : around.map((f) => cellsOf[f])) {
        const [c, d] = pair;
        poly.edges.push([cutIds[c].get(a), cutIds[c].get(b)], [cutIds[d].get(a), cutIds[d].get(b)]);
        poly.hullFaces.push([cutIds[c].get(a), cutIds[c].get(b), cutIds[d].get(a)]);
        // (old corners that are vertices may stick out between the cuts, the edges between them too)
        if (crossing) continue;
        for (const v of [a, b]) poly.hullFaces.push([corner(v), cutIds[c].get(v), cutIds[d].get(v)]);
        for (const facet of pair) poly.hullFaces.push([corner(a), corner(b), cutIds[facet].get(a)]);
      }
      if (!flat) for (const v of [a, b]) poly.hullFaces.push(facetsRound.slice(0, 3).map((c) => cutIds[c].get(v)));
    }
    if (flat) corners.forEach((_, v) => poly.hullFaces.push(cutIds.filter((ids) => ids.has(v)).slice(0, 3).map((ids) => ids.get(v))));
    const seen = new Set();
    poly.edges = poly.edges.filter((ends) => !seen.has(edgeKey(...ends)) && seen.add(edgeKey(...ends)));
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
