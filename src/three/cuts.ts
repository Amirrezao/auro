/* Gem cuts built from their facets.
   A cut stone is a convex solid: every facet is a flat plane, and the stone is what is left of a block after each plane
   has sliced its side away. So a cut is written as a list of planes (normal n, offset w; inside is n·p <= w), and the
   solid is found by clipping a box with every plane in turn. The same plane list later lets a shader follow light
   through the stone exactly, facet by facet.

   Units: the girdle of the round brilliant has radius 1, the crown points up (+y), the girdle sits around y = 0.
   Every other shape is scaled to the same volume, because one carat is one weight whatever the shape.

   Proportions of the round brilliant follow Tolkowsky's ideal and the GIA facet names: table 56%, crown angle 34.5°,
   pavilion angle 40.75°, 8 bezels, 8 stars, 16 upper halves, 16 lower halves, 8 pavilion mains, 57 facets without a culet,
   plus a faceted girdle. Oval, cushion and pear use the same brilliant layout laid on their own outline; the emerald cut
   is a step cut: three rows of long facets on the crown and three on the pavilion, which meet in a keel, not a point. */

/** Small crystals inside the stone (x, y, z): the clarity slider shows more of them. */
export const INC = [
  [0.12, -0.12, 0.18],
  [-0.25, -0.05, -0.1],
  [0.3, -0.2, -0.22],
  [-0.08, 0.02, 0.3],
  [0.22, -0.32, 0.05],
  [-0.32, -0.25, 0.2],
  [0.05, -0.4, -0.28],
  [-0.18, -0.15, -0.34],
  [0.38, -0.08, 0.12],
  [-0.4, -0.1, -0.02],
  [0.1, -0.25, 0.38],
  [-0.05, -0.3, -0.05],
];

export type CutName = 'round' | 'oval' | 'cushion' | 'emerald' | 'pear';
export const CUT_NAMES: CutName[] = ['round', 'oval', 'cushion', 'emerald', 'pear'];

type V3 = [number, number, number];
type V2 = [number, number];
/** A facet plane: unit normal and offset. Points inside the stone have n·p <= w. */
export interface Plane {
  n: V3;
  w: number;
  /** facet family, for counting and for the shader later: table, bezel, star, upper, girdle, main, lower, step */
  kind: string;
}

export interface CutSolid {
  name: CutName;
  /** planes that ended up as a real facet, in the order of `face` below */
  planes: Plane[];
  /** flat triangles: three floats per corner */
  position: Float32Array;
  normal: Float32Array;
  /** index of the facet (into planes) each corner belongs to */
  face: Uint16Array;
  /** number of facets of each kind that survive */
  count: Record<string, number>;
  volume: number;
  /** lowest and highest y, and the largest distance from the axis, after scaling */
  box: { min: V3; max: V3 };
}

const D = Math.PI / 180;
const GIRDLE = 0.025; /* half the girdle thickness, as a share of the radius */

/* ---------- outlines (seen from above) as a support function: how far the outline reaches in direction θ ---------- */
const supportOf = (pts: V2[]) => (t: number) => {
  const c = Math.cos(t),
    s = Math.sin(t);
  let m = -Infinity;
  for (const [x, z] of pts) m = Math.max(m, x * c + z * s);
  return m;
};
const ring = (n: number, f: (a: number) => V2): V2[] =>
  Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));

const OUTLINE: Record<Exclude<CutName, 'emerald'>, (t: number) => number> = {
  round: () => 1,
  /* length to width 1.35 */
  oval: supportOf(ring(256, a => [1.16 * Math.cos(a), 0.86 * Math.sin(a)])),
  /* a square with full, rounded sides (superellipse), a touch longer than wide */
  cushion: supportOf(
    ring(256, a => {
      const c = Math.cos(a),
        s = Math.sin(a),
        e = 2 / 3.2;
      return [0.93 * Math.sign(c) * Math.abs(c) ** e, 0.89 * Math.sign(s) * Math.abs(s) ** e];
    }),
  ),
  /* a round shoulder drawn out to a point: the outline around a circle and a small rounded tip */
  pear: supportOf([
    ...ring(128, a => [-0.24 + 0.86 * Math.cos(a), 0.86 * Math.sin(a)] as V2),
    ...ring(32, a => [1.2 + 0.05 * Math.cos(a), 0.05 * Math.sin(a)] as V2),
  ]),
};

/* a plane sloping up and out at angle a (crown) or down and out (pavilion), facing direction φ,
   passing through the point that lies ρ out from the axis along φ at height y */
const crown = (phi: number, a: number, rho: number, y: number, kind: string): Plane => ({
  n: [Math.sin(a) * Math.cos(phi), Math.cos(a), Math.sin(a) * Math.sin(phi)],
  w: Math.sin(a) * rho + Math.cos(a) * y,
  kind,
});
const pavilion = (phi: number, b: number, rho: number, y: number, kind: string): Plane => ({
  n: [Math.sin(b) * Math.cos(phi), -Math.cos(b), Math.sin(b) * Math.sin(phi)],
  w: Math.sin(b) * rho - Math.cos(b) * y,
  kind,
});
const girdle = (phi: number, rho: number): Plane => ({
  n: [Math.cos(phi), 0, Math.sin(phi)],
  w: rho,
  kind: 'girdle',
});

function brilliant(h: (t: number) => number, girdleFacets: number, pav: number): Plane[] {
  const bezel = 34.5 * D,
    upper = 41.5 * D,
    star = 21 * D,
    main = (40.75 + pav) * D,
    lower = (42 + pav) * D,
    table = 0.56;
  /* the table sits where the bezels, from the girdle, reach the table's corners */
  const yt = GIRDLE + (1 - table) * Math.tan(bezel);
  const P: Plane[] = [{ n: [0, 1, 0], w: yt, kind: 'table' }];
  for (let k = 0; k < 8; k++) {
    const f = k * 45 * D,
      fs = (k + 0.5) * 45 * D;
    P.push(crown(f, bezel, h(f), GIRDLE, 'bezel'));
    /* a star runs from the middle of a table edge down toward the girdle */
    P.push(crown(fs, star, h(fs) * table * Math.cos(22.5 * D), yt, 'star'));
    P.push(pavilion(f, main, h(f), -GIRDLE, 'main'));
  }
  for (let j = 0; j < 16; j++) {
    const f = (j + 0.5) * 22.5 * D;
    P.push(crown(f, upper, h(f) * 1.003, GIRDLE, 'upper'));
    P.push(pavilion(f, lower, h(f) * 1.004, -GIRDLE, 'lower'));
  }
  for (let j = 0; j < girdleFacets; j++) {
    const f = (j * 360 * D) / girdleFacets;
    P.push(girdle(f, h(f)));
  }
  return P;
}

/* emerald cut: an octagon (a rectangle with cropped corners), long rows of facets parallel to each side */
function emerald(pav: number): Plane[] {
  const L = 1.15,
    W = 0.8,
    corner = 0.2;
  const oct: V2[] = [
    [L, W - corner],
    [L - corner, W],
    [-L + corner, W],
    [-L, W - corner],
    [-L, -W + corner],
    [-L + corner, -W],
    [L - corner, -W],
    [L, -W + corner],
  ];
  const h = supportOf(oct);
  const dirs = [0, 45, 90, 135, 180, 225, 270, 315].map(d => d * D);
  const crownRows = [42, 32, 22].map(a => a * D),
    pavRows = [55, 44, 36].map(a => (a + pav) * D),
    stepIn = 0.12,
    pavIn = 0.17;
  const P: Plane[] = [];
  let y = GIRDLE;
  crownRows.forEach((a, i) => {
    dirs.forEach(f => P.push(crown(f, a, h(f) - i * stepIn, y, 'step')));
    y += stepIn * Math.tan(a);
  });
  P.unshift({ n: [0, 1, 0], w: y, kind: 'table' });
  y = -GIRDLE;
  pavRows.forEach((b, i) => {
    dirs.forEach(f => P.push(pavilion(f, b, h(f) - i * pavIn, y, 'step')));
    y -= pavIn * Math.tan(b);
  });
  dirs.forEach(f => P.push(girdle(f, h(f))));
  return P;
}

/** Cut grades as proportions: the pavilion angle decides whether light comes back up (40.75° on the round) or
    leaks out of the base (too shallow: a glassy stone) or darkens under the table (too steep). */
export const GRADE_PAVILION = [-3.5, 2.2, 1, 0]; /* Fair, Good, Very good, Excellent: degrees off the ideal */

export function cutPlanes(name: CutName, pav = 0): Plane[] {
  if (name === 'emerald') return emerald(pav);
  return brilliant(OUTLINE[name], name === 'round' ? 32 : 48, pav);
}

/* ---------- clipping a box down to the stone ---------- */
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const EPS = 1e-9;

interface Face {
  plane: number; /* -1 for the sides of the starting box */
  pts: V3[];
}

function boxFaces(r: number): Face[] {
  const c = (x: number, y: number, z: number): V3 => [x * r, y * r, z * r];
  return [
    { plane: -1, pts: [c(1, -1, -1), c(1, 1, -1), c(1, 1, 1), c(1, -1, 1)] },
    { plane: -1, pts: [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)] },
    { plane: -1, pts: [c(-1, 1, -1), c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1)] },
    { plane: -1, pts: [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)] },
    { plane: -1, pts: [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)] },
    { plane: -1, pts: [c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1), c(1, -1, -1)] },
  ];
}

function clip(faces: Face[], pl: Plane, id: number): Face[] {
  const out: Face[] = [];
  const cap: V3[] = [];
  for (const f of faces) {
    const kept: V3[] = [];
    const m = f.pts.length;
    for (let i = 0; i < m; i++) {
      const a = f.pts[i],
        b = f.pts[(i + 1) % m];
      const da = dot(pl.n, a) - pl.w,
        db = dot(pl.n, b) - pl.w;
      if (da <= EPS) kept.push(a);
      if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
        const t = da / (da - db);
        const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        kept.push(p);
        cap.push(p);
      } else if (Math.abs(da) <= EPS) cap.push(a);
    }
    if (kept.length >= 3) out.push({ plane: f.plane, pts: kept });
  }
  /* the cut leaves a new face on the plane itself: the crossing points, put in order around their centre */
  const uniq: V3[] = [];
  for (const p of cap)
    if (!uniq.some(q => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-7))
      uniq.push(p);
  if (uniq.length >= 3) {
    out.push({ plane: id, pts: order(uniq, pl.n) });
  }
  return out;
}

/* corners of a flat convex face, in order around their centre */
function order(pts: V3[], n: V3): V3[] {
  const c: V3 = [0, 0, 0];
  for (const p of pts) for (let k = 0; k < 3; k++) c[k] += p[k] / pts.length;
  const ref = Math.abs(n[1]) < 0.9 ? ([0, 1, 0] as V3) : ([1, 0, 0] as V3);
  const u = cross(n, ref);
  const ul = Math.hypot(...u);
  const U: V3 = [u[0] / ul, u[1] / ul, u[2] / ul];
  const V = cross(n, U);
  const ang = (p: V3) => {
    const d = sub(p, c);
    return Math.atan2(dot(d, V), dot(d, U));
  };
  return [...pts].sort((p, q) => ang(p) - ang(q));
}

const area = (pts: V3[]) => {
  let s: V3 = [0, 0, 0];
  for (let i = 1; i + 1 < pts.length; i++) {
    const c = cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0]));
    s = [s[0] + c[0], s[1] + c[1], s[2] + c[2]];
  }
  return Math.hypot(...s) / 2;
};

const ROUND_VOLUME = (() => {
  let v = 0;
  return () => (v ||= solid('round', 1).volume);
})();

/** Builds the stone. `scale` is found so every shape has the volume of the round brilliant unless given. */
export function solid(name: CutName, scale?: number, pav = 0): CutSolid {
  const raw = cutPlanes(name, pav);
  let faces = boxFaces(4);
  raw.forEach((p, i) => (faces = clip(faces, p, i)));
  faces = faces.filter(f => f.plane >= 0 && area(f.pts) > 1e-6);
  /* weld: where several facets meet at one point, clipping can leave a corner on one face that its neighbour lacks
     (a crack one hair wide). Every face is rebuilt from all the corners that lie on its plane, so neighbours share
     exactly the same corners along their common edge. */
  const corners: V3[] = [];
  for (const f of faces)
    for (const p of f.pts)
      if (!corners.some(q => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-6))
        corners.push(p);
  faces = faces.map(f => {
    const pl = raw[f.plane];
    const on = corners.filter(p => Math.abs(dot(pl.n, p) - pl.w) < 1e-6);
    return { plane: f.plane, pts: order(on, pl.n) };
  });
  /* volume from the faces (divergence theorem), before scaling */
  let vol = 0;
  for (const f of faces)
    for (let i = 1; i + 1 < f.pts.length; i++) vol += dot(f.pts[0], cross(f.pts[i], f.pts[i + 1])) / 6;
  const s = scale ?? Math.cbrt(ROUND_VOLUME() / vol);

  /* keep only the planes that became facets, renumbered */
  const used = [...new Set(faces.map(f => f.plane))].sort((a, b) => a - b);
  const remap = new Map(used.map((p, i) => [p, i]));
  const planes = used.map(i => ({ n: raw[i].n, w: raw[i].w * s, kind: raw[i].kind }));
  const pos: number[] = [],
    nor: number[] = [],
    fid: number[] = [];
  const min: V3 = [Infinity, Infinity, Infinity],
    max: V3 = [-Infinity, -Infinity, -Infinity];
  for (const f of faces) {
    const id = remap.get(f.plane)!,
      n = raw[f.plane].n;
    for (let i = 1; i + 1 < f.pts.length; i++)
      for (const p of [f.pts[0], f.pts[i], f.pts[i + 1]]) {
        const q: V3 = [p[0] * s, p[1] * s, p[2] * s];
        pos.push(...q);
        nor.push(...n);
        fid.push(id);
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], q[k]);
          max[k] = Math.max(max[k], q[k]);
        }
      }
  }
  const count: Record<string, number> = {};
  for (const p of planes) count[p.kind] = (count[p.kind] ?? 0) + 1;
  return {
    name,
    planes,
    position: new Float32Array(pos),
    normal: new Float32Array(nor),
    face: new Uint16Array(fid),
    count,
    volume: vol * s * s * s,
    box: { min, max },
  };
}
