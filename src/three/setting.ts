/* A solitaire ring made in code, around whatever cut is in it: a band, four claws and a basket rail.
   The claws stand at 45° to the stone's long axes, so on a round brilliant they meet the girdle between the main
   facets, the usual placement; they rise from the band, touch the girdle and bend in over the edge of the crown. A thin
   rail joins them under the girdle (the basket), leaving the pavilion open so light reaches it.
   Units are the scene's: one unit is about 3.8 mm (a one-carat round, 6.5 mm across, is 1.72 units wide). The band is
   the shop's default size, UK L: 16.5 mm inside. */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Group,
  Mesh,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three/webgpu';
import { solid, type CutSolid } from './cuts';

const MM = 1 / 3.78;

/** how far the stone's outline reaches in direction φ, at the girdle, in the stone's own units */
function reach(cut: CutSolid, phi: number): number {
  const c = Math.cos(phi),
    s = Math.sin(phi);
  let m = 0;
  const p = cut.position;
  for (let i = 0; i < p.length; i += 3)
    if (Math.abs(p[i + 1]) < 0.05) m = Math.max(m, p[i] * c + p[i + 2] * s);
  return m;
}

export interface Setting {
  group: Group;
  dispose(): void;
}

/**
 * @param cut the stone
 * @param S the stone's scale in the scene
 * @param girdleY height of the girdle in the scene
 * @param culetY height of the lowest point of the stone in the scene
 * @param band false for the head alone (claws and basket), as a product page shows the centre stone
 * @param halo material for a halo of twenty small round diamonds round the centre stone, or null for none
 * @param paired two slimmer claws side by side at each corner instead of one
 */
export function buildSetting(
  cut: CutSolid,
  S: number,
  girdleY: number,
  culetY: number,
  mat: Material,
  withBand = true,
  halo: Material | null = null,
  paired = false,
): Setting {
  const group = new Group();
  const geos: BufferGeometry[] = [];
  const add = (g: BufferGeometry) => {
    geos.push(g);
    const m = new Mesh(g, mat);
    m.frustumCulled = false;
    group.add(m);
    return m;
  };

  /* the band: 1.8 mm wide at the top tapering to 1.5 mm, 1.6 mm deep, a rounded section, set just under the stone */
  const inner = 8.25 * MM,
    depth = 1.6 * MM,
    width = 1.8 * MM;
  const R = inner + depth / 2;
  const top = culetY - 0.6 * MM;
  const band = new TorusGeometry(R, depth / 2, 24, 160);
  /* the finger runs along z; the torus is drawn in x–y. Squash the section to the band's width, taper it at the base */
  const pos = band.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const up = (Math.atan2(y, x) - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2); /* 0 at the top of the ring */
    const taper = 1 - 0.17 * (0.5 - 0.5 * Math.cos(up));
    pos.setZ(i, z * (width / depth) * taper);
  }
  band.computeVertexNormals();
  if (withBand) add(band).position.set(0, top - R - depth / 2, 0);
  else band.dispose();

  /* four claws at 45°: a tapered rod from the band, up the side of the stone, over the crown's edge.
     Paired claws are two slimmer rods at each corner, about 1.2 mm apart at the girdle. With a halo the claws stand a
     little taller, so their tips show above the small diamonds round the stone. */
  const claw = (paired ? 0.42 : 0.55) * MM;
  const lift = halo ? 0.35 * MM : 0;
  const corners = [0, 1, 2, 3].flatMap(k => {
    const phi = Math.PI / 4 + (k * Math.PI) / 2;
    if (!paired) return [phi];
    const spread = (0.6 * MM) / (reach(cut, phi) * S);
    return [phi - spread, phi + spread];
  });
  for (const phi of corners) {
    const r = reach(cut, phi) * S;
    const c = Math.cos(phi),
      s = Math.sin(phi);
    const at = (rad: number, y: number) => new Vector3(rad * c, y, rad * s);
    const path = new CatmullRomCurve3([
      at(0.9 * MM, top - 0.2 * MM),
      at(r * 0.55, (top + girdleY) / 2 - 0.3 * MM),
      at(r + claw * 0.45, girdleY - 0.35 * MM),
      at(r + claw * 0.35, girdleY + 0.35 * MM + lift),
      at(r - claw * 0.6, girdleY + 0.75 * MM + lift),
    ]);
    const tube = new TubeGeometry(path, 40, claw / 2, 12, false);
    add(tube);
  }

  /* the basket rail: a thin wire following the outline, a little under the girdle */
  const railY = girdleY - 0.3 * (girdleY - culetY);
  const pts: Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const phi = (i / 48) * Math.PI * 2;
    const r = reach(cut, phi) * S * 0.72;
    pts.push(new Vector3(r * Math.cos(phi), railY, r * Math.sin(phi)));
  }
  add(new TubeGeometry(new CatmullRomCurve3(pts, true), 120, 0.22 * MM, 10, true));

  if (halo) addHalo(cut, S, girdleY, mat, halo, group, geos);

  return {
    group,
    dispose: () => geos.forEach(g => g.dispose()),
  };
}

/* one small round brilliant, shared by every halo: a flat-faceted solid two units across */
let melee: BufferGeometry | null = null;
function meleeGeometry() {
  if (!melee) {
    const m = solid('round', 1);
    melee = new BufferGeometry();
    melee.setAttribute('position', new BufferAttribute(m.position, 3));
    melee.setAttribute('normal', new BufferAttribute(m.normal, 3));
  }
  return melee;
}

/**
 * Twenty small diamonds round the centre stone, following its outline (a halo follows the shape: round round a
 * round, pear round a pear), set a hair lower than its girdle on a thin rail. Their size comes from the length of
 * the path: twenty stones touching, with a little metal between them, so a bigger centre stone gets bigger stones.
 */
function addHalo(
  cut: CutSolid,
  S: number,
  girdleY: number,
  mat: Material,
  stoneMat: Material,
  group: Group,
  geos: BufferGeometry[],
) {
  const N = 20,
    STEPS = 180,
    gap = 0.15 * MM;
  const r0 = Array.from({ length: STEPS }, (_, i) => reach(cut, (i / STEPS) * Math.PI * 2) * S);
  const path = (d: number) =>
    r0.map((r, i) => {
      const phi = (i / STEPS) * Math.PI * 2;
      return new Vector3((r + gap + d / 2) * Math.cos(phi), 0, (r + gap + d / 2) * Math.sin(phi));
    });
  const length = (pts: Vector3[]) => pts.reduce((n, p, i) => n + p.distanceTo(pts[(i + 1) % pts.length]), 0);
  /* the stone size and the path depend on each other: a few rounds settle it */
  let d = 1.3 * MM;
  for (let k = 0; k < 4; k++) d = (0.9 * length(path(d))) / N;
  const curve = new CatmullRomCurve3(path(d), true);
  const y = girdleY - 0.12 * d;
  const geo = meleeGeometry();
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / N);
    const m = new Mesh(geo, stoneMat);
    m.frustumCulled = false;
    m.scale.setScalar(d / 2);
    m.position.set(p.x, y, p.z);
    /* each stone turned its own way, so the facets do not all flash at once */
    m.rotation.y = i * 2.399;
    group.add(m);
  }
  /* the rail under them */
  const rail = new TubeGeometry(
    new CatmullRomCurve3(
      path(d).map(p => p.setY(y - 0.42 * d)),
      true,
    ),
    200,
    0.24 * d,
    10,
    true,
  );
  geos.push(rail);
  const rm = new Mesh(rail, mat);
  rm.frustumCulled = false;
  group.add(rm);
}
