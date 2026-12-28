import { Vector4 } from 'three';

// Options → Truncate: every corner of a regular polytope cut off square to the line out to it, all to
// the same depth, from none (0) to as deep as leaves nothing of the old sides (1). On the way the cuts
// meet: along the edges (rectified), then in 4D within the faces too, till they alone are the sides:
// the dual. (A stellation has its points cut, back to the shape it was made from: stellate.js.)
//
// Between two of those stages the shape keeps its make-up and its corners only slide. In stage k there's
// one for each k-face and (k+1)-face it's in (0: corners, 1: edges, 2: faces, 3: cells), going from
// the middle of the first to the middle of the second.

/** How far along each stage ends: multiples of 5 %, so a gamepad's steps stop there. */
const STOPS_3D = [0, 0.5, 1];
const STOPS_4D = [0, 0.35, 0.7, 1];
const NEAR = 1e-6;

/** { stage, along }: `along` is 0 to 1 within the stage; 1 only at the very end. */
export function stageAt(amount, flat) {
  const stops = flat ? STOPS_3D : STOPS_4D;
  const last = stops.length - 2;
  let stage = 0;
  while (stage < last && amount > stops[stage + 1] - NEAR) stage++;
  const along = (amount - stops[stage]) / (stops[stage + 1] - stops[stage]);
  return { stage, along: along < NEAR ? 0 : along > 1 - NEAR ? 1 : along };
}

/**
 * A convex regular polytope's parts and how they fit: `centers[rank]`, the middle of each corner, edge,
 * face (and cell); `flags`, every [corner, edge, face(, cell)] each in the next.
 */
export function anatomy(poly) {
  const middle = (ids) => ids.reduce((sum, v) => sum.add(poly.verts[v]), new Vector4(0, 0, 0, 0)).divideScalar(ids.length);
  const edgeIds = new Map(poly.edges.flatMap(([a, b], e) => [[`${a},${b}`, e], [`${b},${a}`, e]]));
  const flat = poly.dimension === 3;
  const cellsOf = poly.faces.map(() => []);
  poly.cellFaces.forEach((faces, c) => faces.forEach((f) => cellsOf[f].push(c)));
  const flags = [];
  poly.faces.forEach((face, f) =>
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      const e = edgeIds.get(`${a},${b}`);
      for (const v of [a, b])
        if (flat) flags.push([v, e, f]);
        else for (const c of cellsOf[f]) flags.push([v, e, f, c]);
    }),
  );
  const centers = [poly.verts, poly.edges.map(middle), poly.faces.map(middle)];
  if (!flat) centers.push(poly.cellFaces.map((faces) => middle([...new Set(faces.flatMap((f) => poly.faces[f]))])));
  return { flags, centers, makeUps: new Map() };
}

/**
 * The polytope of `anatomy` cut by `amount` (over 0): { verts, edges, faces, facetFaces }. `facetFaces`:
 * the faces round each facet (a 3D shape's faces, a 4D one's cells), the old ones first, then the cuts, one a corner.
 */
export function truncate(anatomy, amount) {
  const { centers, makeUps } = anatomy;
  const { stage, along } = stageAt(amount, centers.length === 3);
  // where the cuts just meet, the corners about each middle have come together as one
  const key = `${stage} ${along === 0 ? 'from' : along === 1 ? 'to' : 'between'}`;
  if (!makeUps.has(key)) makeUps.set(key, makeUp(anatomy, stage, along));
  const { corners, ...rest } = makeUps.get(key);
  return { ...rest, verts: corners.map(([a, b]) => centers[stage][a].clone().lerp(centers[stage + 1][b], along)) };
}

/**
 * What the shape's made of in a stage. Each edge and face is all the corners between some part of the
 * old shape and a bigger one it's in (ranks `from` and `to`: -1 is nothing, the top rank the whole shape).
 */
function makeUp({ flags, centers }, k, along) {
  const top = centers.length;
  const inRange = ([from, to]) => from >= -1 && to <= top;
  const between = (flag, [from, to]) => (flag[from] ?? 0) * 1e6 + (flag[to] ?? 0);
  const corners = [];
  const ids = new Map();
  const cornerOf = (flag) => {
    const key = along === 0 ? flag[k] : along === 1 ? flag[k + 1] : between(flag, [k, k + 1]);
    if (!ids.has(key)) ids.set(key, corners.push([flag[k], flag[k + 1]]) - 1);
    return ids.get(key);
  };
  const cornerIds = flags.map(cornerOf);

  const edges = []; // those with two ends still apart
  const edgeTypes = [[k, k + 2], [k - 1, k + 1]].filter(inRange).map((type) => {
    const ends = new Map();
    flags.forEach((flag, n) => {
      const key = between(flag, type);
      if (!ends.has(key)) ends.set(key, new Set());
      ends.get(key).add(cornerIds[n]);
    });
    for (const [key, pair] of ends) {
      if (pair.size === 2) edges.push([...pair]);
      else ends.delete(key);
    }
    return { type, ends };
  });

  const faces = [];
  const facetFaces = [...centers[top - 1], ...centers[0]].map(() => []);
  for (const type of [[k - 2, k + 1], [k - 1, k + 2], [k, k + 3]].filter(inRange)) {
    const found = new Map(); // each face's { sides, facets }
    flags.forEach((flag) => {
      const key = between(flag, type);
      if (!found.has(key)) found.set(key, { sides: new Set(), facets: new Set() });
      const { sides, facets } = found.get(key);
      for (const { type: edge, ends } of edgeTypes)
        if (edge[0] >= type[0] && edge[1] <= type[1]) {
          const pair = ends.get(between(flag, edge));
          if (pair) sides.add(pair);
        }
      if (type[1] < top) facets.add(flag[top - 1]);
      if (type[0] >= 0) facets.add(centers[top - 1].length + flag[0]);
    });
    for (const { sides, facets } of found.values()) {
      if (sides.size < 3) continue; // (shrunk to a point)
      for (const facet of facets) facetFaces[facet].push(faces.length);
      faces.push(inOrder([...sides].map((ends) => [...ends])));
    }
  }
  return { corners, edges, faces, facetFaces };
}

/** A polygon's sides (pairs of corners, any order) as its corners, going round. */
function inOrder(sides) {
  const beside = new Map();
  for (const [a, b] of sides) {
    beside.set(a, [...(beside.get(a) ?? []), b]);
    beside.set(b, [...(beside.get(b) ?? []), a]);
  }
  const round = [sides[0][0]];
  for (let last = null, at = round[0]; round.length < sides.length; ) {
    const next = beside.get(at).find((v) => v !== last);
    round.push(next);
    [last, at] = [at, next];
  }
  return round;
}

// Those with names of their own, by the shape they're cut from: the cuts just meeting along its edges
const RECTIFIED = {
  33: { name: 'Octahedron', schlafli: '{3,4}' },
  34: { name: 'Cuboctahedron', schlafli: 'r{4,3}' },
  43: { name: 'Cuboctahedron', schlafli: 'r{4,3}' },
  35: { name: 'Icosidodecahedron', schlafli: 'r{5,3}' },
  53: { name: 'Icosidodecahedron', schlafli: 'r{5,3}' },
  334: { name: '24-cell', schlafli: '{3,4,3}' },
};

/** The { name, schlafli } of `shape` (one of `shapes`) cut by `amount`. */
export function truncatedShape(shape, amount, shapes) {
  if (amount < NEAR) return shape;
  const find = (id) => shapes.find((s) => s.id === id);
  if (shape.base) return amount > 1 - NEAR ? find(shape.base) : { name: `Truncated ${shape.name}` };
  const { stage, along } = stageAt(amount, shape.flat);
  const cut = (prefix, symbol, { name, schlafli }) => ({ name: `${prefix} ${name}`, schlafli: `${symbol}${schlafli}` });
  const rectified = (s) => RECTIFIED[s.id] ?? cut('Rectified', 'r', s);
  const dual = find([...shape.id].reverse().join(''));
  if (along === 1) return dual;
  if (stage === 0) return cut('Truncated', 't', shape);
  if (stage === 1 && along === 0) return rectified(shape);
  if (stage === 1 && !shape.flat) return cut('Bitruncated', '2t', shape);
  return along === 0 ? rectified(dual) : cut('Truncated', 't', dual);
}
