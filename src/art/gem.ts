import { METALS, STONES, short, stoneOf } from '../data/catalogue';
import type { Metal, MetalKey, Piece, StoneColour } from '../types';
import { imageId, picture, type PictureSlot } from '../ui/picture';

type Pt = [number, number];
interface CutShape {
  /** Horizontal squash of the outline. */
  sx: number;
  /** Centre of the facet fan (the pear is off-centre). */
  c?: Pt;
  /** Point on the outline at angle t. */
  P?: (t: number) => Pt;
}

/* ---------- gem drawing ---------- */
const TAU = Math.PI * 2;
const CUTS: Record<string, CutShape> = {
  round: { sx: 1, P: (t: number): Pt => [Math.sin(t), -Math.cos(t)] },
  oval: { sx: 0.76, P: (t: number): Pt => [0.76 * Math.sin(t), -Math.cos(t)] },
  cushion: {
    sx: 0.95,
    P: (t: number): Pt => {
      const s = Math.sin(t),
        c = Math.cos(t),
        R = 0.92 / Math.pow(s * s * s * s + c * c * c * c, 0.25);
      return [R * s, -R * c];
    },
  },
  pear: {
    sx: 0.6,
    c: [0, 0.25],
    P: (t: number): Pt => {
      const u = ((t % TAU) + TAU) % TAU;
      return [0.92 * Math.sin(u) * Math.pow(Math.sin(u / 2), 1.5), -Math.cos(u)];
    },
  },
  emerald: { sx: 0.72 },
};
const OCT = (f: number): Pt[] => {
  const w = 0.72 * f,
    h = f,
    c = 0.26 * f;
  return [
    [-w + c, -h],
    [w - c, -h],
    [w, -h + c],
    [w, h - c],
    [w - c, h],
    [-w + c, h],
    [-w, h - c],
    [-w, -h + c],
  ];
};
const pt = (cut: string, f: number, t: number): Pt => {
  const C = CUTS[cut],
    p = C.P!(t),
    c = C.c || [0, 0];
  return [c[0] + f * (p[0] - c[0]), c[1] + f * (p[1] - c[1])];
};
/** Per-facet tone: lightness offset, sparkle weight, twinkle phase. */
const FT: Record<string, [number, number, number]> = {
  pa: [6, 0.9, 0],
  pb: [-3, 0.9, 3.14],
  tt: [10, 0.5, 1],
  st: [4, 1, 0.6],
  bz: [0, 1.1, 2],
  g1: [-4, 1, 1],
  g2: [-9, 1, 2.6],
  s0: [-8, 1, 0],
  s1: [-1, 1, 1.3],
  s2: [6, 1, 2.6],
  tb: [12, 0.35, 0],
};
function fill(st: StoneColour, t: string, a: number, L: number) {
  const f = FT[t],
    tw = Math.cos(3 * a + 2 * L + f[2]);
  let l = st.l + f[0] + st.amp * f[1] * (0.6 * Math.cos(a - L) + 0.4 * tw);
  l = Math.max(8, Math.min(97, l));
  const s = st.s * (l > 62 ? Math.max(0.25, 1 - (l - 62) / 55) : 1),
    h = st.fire ? st.h + st.fire * tw : st.h;
  return `hsl(${Math.round(h)} ${Math.round(s)}% ${l.toFixed(1)}%)`;
}
const FLARE =
  'M0,-1C.07,-.22 .22,-.07 1,0C.22,.07 .07,.22 0,1C-.07,.22 -.22,.07 -1,0C-.22,-.07 -.07,-.22 0,-1Z';
const flareT = (cx: number, cy: number, r: number, sx: number, L: number) =>
  `translate(${(cx + r * 0.5 * sx * Math.cos(L)).toFixed(1)} ${(cy + r * 0.5 * Math.sin(L)).toFixed(1)}) scale(${(r * 0.2).toFixed(1)})`;
function outline(cut: string, f: number, cx: number, cy: number, r: number) {
  const pts = cut === 'emerald' ? OCT(f) : Array.from({ length: 48 }, (_, i) => pt(cut, f, (i * TAU) / 48));
  return pts.map(p => (cx + r * p[0]).toFixed(1) + ',' + (cy + r * p[1]).toFixed(1)).join(' ');
}
export function gem(cut: string, stone: string, cx: number, cy: number, r: number, L: number, n = 8) {
  const st = stoneOf(stone)!,
    out: string[] = [],
    C = CUTS[cut],
    c = C.c || [0, 0];
  const add = (t: string, pts: Pt[]) => {
    let mx = 0,
      my = 0;
    for (const p of pts) {
      mx += p[0];
      my += p[1];
    }
    mx /= pts.length;
    my /= pts.length;
    const a = Math.atan2(my - c[1], mx - c[0]);
    out.push(
      `<polygon data-t="${t}" data-a="${a.toFixed(3)}" points="${pts.map(p => (cx + r * p[0]).toFixed(1) + ',' + (cy + r * p[1]).toFixed(1)).join(' ')}" fill="${fill(st, t, a, L)}"/>`,
    );
  };
  if (cut === 'emerald') {
    const rings = [1, 0.82, 0.64, 0.46].map(OCT);
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        add('s' + k, [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]]);
      }
    add('tb', rings[3]);
  } else {
    const d = TAU / n,
      T = (k: number) => pt(cut, 0.52, k * d),
      S = (k: number) => pt(cut, 0.77, (k + 0.5) * d),
      I = (k: number) => pt(cut, 0.27, (k + 0.5) * d),
      G = (k: number) => pt(cut, 1, k * d);
    for (let k = 0; k < n; k++) {
      add('pa', [c, T(k), I(k)]);
      add('pb', [c, I(k), T(k + 1)]);
      add('tt', [T(k), T(k + 1), I(k)]);
      add('st', [T(k), S(k), T(k + 1)]);
      add('bz', [T(k), S(k - 1), G(k), S(k)]);
      add('g1', [S(k), G(k), G(k + 0.25), G(k + 0.5)]);
      add('g2', [S(k), G(k + 0.5), G(k + 0.75), G(k + 1)]);
    }
  }
  const gx = cx + r * c[0],
    gy = cy + r * c[1],
    big = r >= 28;
  return `<g class="gem" data-cx="${gx.toFixed(1)}" data-cy="${gy.toFixed(1)}" data-r="${r.toFixed(1)}" data-sx="${C.sx}"><g data-stone="${stone}" stroke="hsla(${st.h},70%,94%,.3)" stroke-width=".5" stroke-linejoin="round">${out.join('')}</g><polygon points="${outline(cut, 1, cx, cy, r)}" fill="url(#gloss)"/>${big ? `<path class="flare" d="${FLARE}" fill="#fff" opacity=".92" transform="${flareT(gx, gy, r, C.sx, L)}"/>` : ''}</g>`;
}
/** Re-shades every drawn gem in an SVG for a new light angle. */
export function relight(svg: ParentNode, L: number) {
  svg.querySelectorAll<SVGGElement>('.gem').forEach(G => {
    const g = G.firstElementChild as SVGGElement,
      st = stoneOf(g.dataset.stone!)!;
    for (const p of g.children as HTMLCollectionOf<SVGElement>)
      p.setAttribute('fill', fill(st, p.dataset.t!, +p.dataset.a!, L));
    const f = G.lastElementChild!;
    if (f.getAttribute('class') === 'flare') {
      const d = G.dataset;
      f.setAttribute('transform', flareT(+d.cx!, +d.cy!, +d.r!, +d.sx!, L));
    }
  });
}
export const L0 = -2.3;
let uid = 0;
const N = (v: number) => (+v).toFixed(1);
const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${2 * rx},0a${rx},${ry} 0 1,0 ${-2 * rx},0Z`;
function mdefs(m: string, M: Metal) {
  const st = M.g
    .map((c, i) => `<stop offset="${[0, 0.12, 0.3, 0.5, 0.62, 0.82, 1][i]}" stop-color="${c}"/>`)
    .join('');
  return `<defs><linearGradient id="${m}" x1="0" y1="0" x2="1" y2="1">${st}</linearGradient><linearGradient id="${m}h" x1="0" y1="0" x2="1" y2="0">${st}</linearGradient><linearGradient id="${m}v" x1="0" y1="0" x2="0" y2="1">${st}</linearGradient><linearGradient id="${m}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.dk}"/><stop offset=".55" stop-color="${M.g[2]}"/><stop offset="1" stop-color="${M.g[1]}"/></linearGradient></defs>`;
}
const pave = (m: string, x: number, y: number, r: number) =>
  `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r * 1.28)}" fill="url(#${m})" stroke="rgba(0,0,0,.28)" stroke-width=".4"/><circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="url(#dia)"/><path d="M${N(x - r * 0.62)},${N(y)}L${N(x)},${N(y - r * 0.62)}L${N(x + r * 0.62)},${N(y)}L${N(x)},${N(y + r * 0.62)}Z" fill="#fff" opacity=".8"/>`;
const shadow = (x: number, y: number, rx: number, ry: number, h: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="rgba(23,21,58,.38)" filter="url(#blur6)"/><ellipse cx="${x + 6}" cy="${y}" rx="${rx * 0.55}" ry="${ry * 0.7}" fill="hsl(${h} 85% 58%)" opacity=".4" filter="url(#blur6)"/>`;
function claws(p: Piece, m: string, M: Metal, cx: number, cy: number, r: number, ts?: number[]) {
  const c = CUTS[p.cut].c || [0, 0];
  const pts =
    p.cut === 'emerald'
      ? [
          [-0.6, -0.9],
          [0.6, -0.9],
          [0.6, 0.9],
          [-0.6, 0.9],
        ]
      : (ts || (p.cut === 'pear' ? [0, 0.36, 0.64] : [1 / 8, 3 / 8, 5 / 8, 7 / 8])).map(t =>
          pt(p.cut, 1, t * TAU),
        );
  return pts
    .map(q => {
      const a = Math.atan2(q[1] - c[1], q[0] - c[0]),
        x = cx + r * q[0],
        y = cy + r * q[1],
        len = r * 0.3,
        w = r * 0.13;
      return `<g transform="translate(${N(x)} ${N(y)}) rotate(${N((a * 180) / Math.PI)})"><rect x="${N(-len * 0.66)}" y="${N(-w / 2)}" width="${N(len)}" height="${N(w)}" rx="${N(w / 2)}" fill="url(#${m}v)" stroke="${M.dk}" stroke-width=".5"/><ellipse cx="${N(-len * 0.3)}" cy="${N(-w * 0.16)}" rx="${N(len * 0.2)}" ry="${N(w * 0.15)}" fill="#fff" opacity=".85"/></g>`;
    })
    .join('');
}
interface HeadOptions {
  halo?: number | boolean;
  claws?: number | boolean;
}
function head(
  p: Piece,
  m: string,
  M: Metal,
  cx: number,
  cy: number,
  r: number,
  L: number,
  o: HeadOptions = {},
) {
  const O = (f: number) => outline(p.cut, f, cx, cy, r);
  let s = '';
  if (o.halo && p.cut !== 'emerald') {
    s += `<polygon points="${O(1.34)}" fill="url(#${m})" stroke="${M.dk}" stroke-width=".7"/><polygon points="${O(1.305)}" fill="none" stroke="${M.lt}" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0.1 3.1"/><polygon points="${O(1.045)}" fill="${M.dk}"/>`;
    for (let i = 0; i < 20; i++) {
      const q = pt(p.cut, 1.165, ((i + 0.5) * TAU) / 20);
      s += pave(m, cx + r * q[0], cy + r * q[1], r * 0.072);
    }
  } else
    s += `<polygon points="${O(1.14)}" fill="url(#${m})" stroke="${M.dk}" stroke-width=".7"/><polygon points="${O(1.095)}" fill="none" stroke="${M.lt}" stroke-width="1" opacity=".85"/><polygon points="${O(1.04)}" fill="${M.dk}"/>`;
  s += gem(p.cut, p.stone, cx, cy, r, L);
  if (o.claws) s += claws(p, m, M, cx, cy, r);
  return s;
}
function chain(m: string, x0: number, y0: number, qx: number, qy: number, x1: number, y1: number, n = 36) {
  let s = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      u = 1 - t,
      x = u * u * x0 + 2 * u * t * qx + t * t * x1,
      y = u * u * y0 + 2 * u * t * qy + t * t * y1,
      a = N(
        (Math.atan2(2 * u * (qy - y0) + 2 * t * (y1 - qy), 2 * u * (qx - x0) + 2 * t * (x1 - qx)) * 180) /
          Math.PI,
      );
    s +=
      i % 2
        ? `<ellipse cx="${N(x)}" cy="${N(y)}" rx="3.8" ry="1.2" transform="rotate(${a} ${N(x)} ${N(y)})" fill="url(#${m}v)"/>`
        : `<ellipse cx="${N(x)}" cy="${N(y)}" rx="4.6" ry="2.6" transform="rotate(${a} ${N(x)} ${N(y)})" fill="none" stroke="url(#${m}v)" stroke-width="1.4"/>`;
  }
  return s;
}
export interface ArtOptions {
  /** Layout slot of the photo; see SIZES in ui/picture. Cards by default. */
  size?: PictureSlot;
  /** The photo is the largest thing on the first screen. */
  first?: boolean;
  metal?: MetalKey;
  light?: number;
}
/** A product photo, or a drawing for bespoke pieces. */
export function art(p: Piece, o: ArtOptions = {}) {
  if (!p.bespoke)
    return picture(imageId(p.id), {
      size: o.size ?? 'card',
      first: o.first,
      cls: 'photo',
      alt: `${p.name}: ${short(p)} in 18-carat ${METALS[p.metal].name.toLowerCase()}`,
      attrs: 'draggable="false"',
    });
  const metal = o.metal || p.metal,
    L = o.light ?? L0,
    m = 'm' + ++uid,
    M = METALS[metal],
    k = p.scale || 1,
    h = STONES[p.stone].h,
    sx = CUTS[p.cut].sx;
  let b = '';
  if (p.type === 'ring') {
    const r = (p.halo ? 54 : 64) * k,
      ex = Math.max(120, 200 - r * sx * (p.halo ? 1.34 : 1.14) + 3);
    b += shadow(200, 374, 104, 10, h);
    b += `<mask id="${m}j"><path d="${ell(200, 255, 92, 100)}" fill="#fff"/><path d="${ell(200, 264, 92, 100)}" fill="#000"/></mask><rect x="100" y="150" width="200" height="120" fill="url(#${m}d)" mask="url(#${m}j)"/>
    <mask id="${m}k"><path d="${ell(200, 267, 75, 83)}" fill="#fff"/><path d="${ell(200, 258, 75, 83)}" fill="#000"/></mask><rect x="120" y="180" width="160" height="175" fill="url(#${m}d)" mask="url(#${m}k)"/>
    <path fill-rule="evenodd" fill="url(#${m}h)" stroke="${M.dk}" stroke-width=".8" d="${ell(200, 264, 92, 100)}${ell(200, 267, 75, 83)}"/>
    <path d="${ell(200, 265.5, 89, 97)}" fill="none" stroke="#fff" stroke-width="1.3" opacity=".7" stroke-dasharray="150 440" stroke-dashoffset="-250"/>
    <path d="${ell(200, 266.5, 78, 86)}" fill="none" stroke="#fff" stroke-width="1" opacity=".55" stroke-dasharray="110 420" stroke-dashoffset="-20"/>`;
    if (p.pave)
      for (const sg of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const a = ((27 + i * 8.6) * Math.PI) / 180;
          b += pave(m, 200 + sg * 83.5 * Math.sin(a), 265.5 - 91.5 * Math.cos(a), 4.7 - i * 0.28);
        }
    for (const sg of [-1, 1]) {
      const d = `M${200 + sg * 69},${198}Q${200 + sg * (200 - ex + 8)},172 ${200 + sg * (200 - ex)},150`;
      b += `<path d="${d}" fill="none" stroke="url(#${m}v)" stroke-width="7.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${M.lt}" stroke-width="1.3" stroke-linecap="round" opacity=".8" transform="translate(${-sg * 1.6} -1)"/>`;
    }
    b += head(p, m, M, 200, 146, r, L, { halo: p.halo, claws: !p.halo });
  } else if (p.type === 'pendant') {
    const r = (p.halo ? 54 : 64) * k,
      cy = 188 + r * (p.halo ? 1.34 : 1.14);
    b +=
      shadow(200, 386, 78, 8, h) +
      chain(m, 22, -8, 112, 116, 197, 150) +
      chain(m, 378, -8, 288, 116, 203, 150);
    b +=
      `<path fill-rule="evenodd" fill="url(#${m}h)" stroke="${M.dk}" stroke-width=".6" d="M200,138C186,138 184,160 193,177L207,177C216,160 214,138 200,138ZM200,146C193,146 192,160 196.5,170L203.5,170C208,160 207,146 200,146Z"/>
    <path d="M194,150C192,158 193,166 196,173" fill="none" stroke="#fff" stroke-width="1.1" opacity=".75"/>
    <circle cx="200" cy="183" r="5.2" fill="none" stroke="url(#${m}v)" stroke-width="2.4"/>` +
      pave(m, 200, 177, 2.6);
    b += head(p, m, M, 200, cy, r, L, { halo: p.halo, claws: !p.halo });
  } else if (p.type === 'earrings') {
    const r = 58 * k;
    for (const x of [124, 276]) {
      b += shadow(x, 380, 46, 7, h);
      b +=
        `<circle cx="${x}" cy="92" r="20" fill="url(#${m})" stroke="${M.dk}" stroke-width=".6"/><circle cx="${x}" cy="92" r="18.2" fill="none" stroke="${M.lt}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="0.1 2.9"/><circle cx="${x}" cy="92" r="15.6" fill="${M.dk}"/>` +
        gem('round', p.stone, x, 92, 14.4, L);
      b += `<circle cx="${x}" cy="117" r="5" fill="none" stroke="url(#${m}v)" stroke-width="2.2"/><ellipse cx="${x}" cy="128" rx="2" ry="6.5" fill="url(#${m}h)"/>
      <path d="M${x - 10},146Q${x},128 ${x + 10},146L${x + 5},152L${x - 5},152Z" fill="url(#${m}h)" stroke="${M.dk}" stroke-width=".5"/>`;
      b += head(p, m, M, x, 148 + r * 1.14, r, L, { claws: 1 });
    }
  } else {
    b += shadow(200, 334, 165, 13, h);
    b += `<path d="M50,200 A150,80 0 0 1 350,200" fill="none" stroke="url(#${m}h)" stroke-width="2.4"/>`;
    for (let i = 0; i < 13; i++) {
      const a = ((190 + i * 13.3) * Math.PI) / 180,
        q = -Math.sin(a);
      b += `<circle cx="${N(200 + 150 * Math.cos(a))}" cy="${N(200 + 80 * Math.sin(a))}" r="${N(8.5 - 3.2 * q)}" fill="url(#${m}d)" stroke="${M.dk}" stroke-width=".5"/>`;
    }
    b += `<rect x="186" y="112" width="28" height="15" rx="3.5" fill="url(#${m}h)" stroke="${M.dk}" stroke-width=".6"/><path d="M200,113V126" stroke="${M.dk}" stroke-width=".8"/>`;
    const gs = [];
    for (let i = 0; i < 11; i++) {
      const a = ((8 + i * 16.4) * Math.PI) / 180;
      gs.push({ x: 200 + 150 * Math.cos(a), y: 200 + 80 * Math.sin(a), r: 13 + 8 * Math.sin(a) });
    }
    for (let i = 0; i < 10; i++)
      b += `<ellipse cx="${N((gs[i].x + gs[i + 1].x) / 2)}" cy="${N((gs[i].y + gs[i + 1].y) / 2)}" rx="6" ry="3.4" fill="url(#${m}v)" stroke="${M.dk}" stroke-width=".4"/>`;
    gs.sort((u, v) => u.r - v.r);
    for (const g of gs)
      b +=
        `<circle cx="${N(g.x)}" cy="${N(g.y)}" r="${N(g.r + 4.4)}" fill="url(#${m})" stroke="${M.dk}" stroke-width=".6"/>${g.r > 15 ? `<circle cx="${N(g.x)}" cy="${N(g.y)}" r="${N(g.r + 2.9)}" fill="none" stroke="${M.lt}" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="0.1 2.6"/>` : ''}<circle cx="${N(g.x)}" cy="${N(g.y)}" r="${N(g.r + 1)}" fill="${M.dk}"/>` +
        gem('round', p.stone, g.x, g.y, g.r, L);
  }
  return `<svg viewBox="0 0 400 400" role="img" aria-label="${p.name}: ${short(p)} in 18-carat ${M.name.toLowerCase()}">${mdefs(m, M)}${b}</svg>`;
}
