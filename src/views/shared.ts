import type { MetalKey, Piece } from '../types';
import { art } from '../art/gem';
import { selections, recent, saved } from '../core/state';
import { CUSTOM, HEART, METALS, SIZES, STONES, byId, defSize, esc, fmt, short } from '../data/catalogue';
import { hueVar } from '../data/hue';

/* ================= gallery edition: views ================= */
export const ROOMC: Record<string, string> = {
  emerald: '#0B4F3B',
  ruby: '#6E0E22',
  sapphire: '#122663',
  diamond: '#2E3440',
  morganite: '#7A3F31',
  amethyst: '#3B1858',
};
const P3OK =
  typeof matchMedia === 'function' &&
  matchMedia('(color-gamut: p3)').matches &&
  CSS.supports('color', 'oklch(50% .1 10)');
/** Pushes an sRGB hex colour towards the Display P3 gamut, as oklch. */
function p3c(hex: string) {
  const n = parseInt(hex.slice(1), 16),
    f = (x: number) => {
      x /= 255;
      return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
  const r = f(n >> 16),
    g = f((n >> 8) & 255),
    b = f(n & 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B),
    H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  if (C < 0.03) return hex;
  return `oklch(${(L * 100).toFixed(1)}% ${Math.min(C * 1.28, 0.34).toFixed(3)} ${H.toFixed(1)})`;
}
const P3MAP: Record<string, string> = {};
export const roomC = (k: string) => {
  const h = ROOMC[k] || '#1A1A1A';
  return P3OK ? P3MAP[h] || (P3MAP[h] = p3c(h)) : h;
};
export const hueOf = (k: string) => (STONES[k] || CUSTOM[k] || { h: 0 }).h;
selections.pdp.velvet = true;

/* ---------- shared pieces ---------- */
export const heartBtn = (p: Piece, cls = 'heart') =>
  `<button class="${cls}" data-act="save" data-v="${p.id}" aria-pressed="${saved.includes(p.id)}" aria-label="Save ${p.name}">${HEART}</button>`;
/** A product card. Also used directly as an Array.map callback, so extra arguments are ignored. */
export const card = (
  p: Piece,
  _i?: number,
  _a?: unknown,
  lay: unknown = '',
) => `<article class="card ${typeof lay === 'string' ? lay : ''}">
  <div class="artbox"><a class="frame art" href="#piece-${p.id}" style="${hueVar(STONES[p.stone].h)}" aria-label="${p.name}">${art(p)}</a>${heartBtn(p)}<button class="quick" data-act="quick" data-v="${p.id}">Quick look</button></div>
  <a class="cap" href="#piece-${p.id}"><h3>${p.name}</h3><span class="pr">${fmt(p.price)}</span><span class="sub">${short(p)}</span></a></article>`;
export const editorial = (list: Piece[]) => `<div class="row4">${list.map(p => card(p)).join('')}</div>`;
export function initSel(key: 'pdp' | 'quick', p: Piece) {
  if (selections[key].id !== p.id)
    selections[key] = {
      id: p.id,
      metal: p.metal,
      size: defSize(p),
      qty: 1,
      engr: '',
      velvet: selections[key].velvet,
    };
}
export function engrSVG(t: string | undefined, metal: MetalKey) {
  const M = METALS[metal].c,
    w = esc(t) || 'Your words here',
    dim = t ? '' : ' opacity=".55"';
  return `<svg viewBox="0 0 320 140" role="img" aria-label="Engraving preview: ${w}"><defs>
<linearGradient id="egi" x1="0" x2="1"><stop offset="0" stop-color="${M[0]}"/><stop offset=".22" stop-color="${M[2]}"/><stop offset=".5" stop-color="${M[1]}"/><stop offset=".78" stop-color="${M[2]}"/><stop offset="1" stop-color="${M[0]}"/></linearGradient>
<linearGradient id="egs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".5" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<linearGradient id="ego" x1="0" x2="1"><stop offset="0" stop-color="${M[0]}"/><stop offset=".3" stop-color="${M[1]}"/><stop offset=".46" stop-color="#fff"/><stop offset=".56" stop-color="${M[1]}"/><stop offset="1" stop-color="${M[0]}"/></linearGradient>
<linearGradient id="egv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
<path id="egp" d="M34,74 A126,37 0 0 1 286,74"/></defs>
<path d="M20,60 A140,40 0 0 1 300,60 L300,90 A140,40 0 0 0 20,90Z" fill="url(#egi)"/><path d="M20,60 A140,40 0 0 1 300,60 L300,90 A140,40 0 0 0 20,90Z" fill="url(#egs)"/>
<g font-family="Instrument Serif,Didot,serif" font-style="italic" font-size="18" text-anchor="middle" letter-spacing=".5"${dim}>
<text fill="rgba(255,255,255,.45)" transform="translate(0,.8)"><textPath href="#egp" startOffset="50%">${w}</textPath></text>
<text fill="rgba(40,26,8,.78)"><textPath href="#egp" startOffset="50%">${w}</textPath></text></g>
<path d="M20,60 A140,40 0 0 0 300,60 L300,90 A140,40 0 0 1 20,90Z" fill="url(#ego)"/><path d="M20,60 A140,40 0 0 0 300,60 L300,90 A140,40 0 0 1 20,90Z" fill="url(#egv)"/>
<ellipse cx="160" cy="60" rx="140" ry="40" fill="none" stroke="${M[2]}" stroke-width="1.4"/><path d="M60,92 Q120,99 168,99" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
}
export const metalNote = (p: Piece, m: MetalKey) =>
  `Photographed in ${METALS[p.metal].name.toLowerCase()}. Yours is made to order in ${METALS[m].name.toLowerCase()}.`;
export function optsHTML(p: Piece, key: 'pdp' | 'quick') {
  const s = selections[key],
    Z = SIZES[p.type];
  return `<div data-opts="${key}">
    <div class="opt"><h2 class="oh"><span>Metal</span><strong class="metal-name">${METALS[s.metal].name}, 18 carat</strong></h2>
      <div class="pills">${Object.entries(METALS)
        .map(
          ([k, m]) =>
            `<button class="swatch" data-act="metal" data-v="${k}" aria-pressed="${s.metal === k}"><i style="background:linear-gradient(135deg,${m.c[0]},${m.c[1]} 55%,${m.c[2]})"></i>${m.name}</button>`,
        )
        .join('')}</div>
      <p class="note shown"${s.metal === p.metal ? ' hidden' : ''}>${metalNote(p, s.metal)}</p></div>
    ${Z ? `<div class="opt"><h2 class="oh"><span>${Z.label}${Z.unit ? ' (' + Z.unit + ')' : ''}</span>${p.type === 'ring' ? '<button class="lb" data-act="sizeguide">Size guide</button>' : ''}</h2><div class="pills">${Z.v.map(v => `<button class="size" data-act="size" data-v="${v}" aria-pressed="${s.size === v}">${v}</button>`).join('')}</div></div>` : ''}
    ${key === 'pdp' && p.type === 'ring' ? `<div class="opt"><label class="oh" for="engr"><span>Engraving inside the band</span><span>Free, up to 20 characters</span></label><div class="engr"><input class="text" id="engr" maxlength="20" value="${esc(s.engr)}" placeholder="Your words"><div id="engr-prev">${engrSVG(s.engr, s.metal)}</div></div></div>` : ''}
    <div class="buy">
      <div class="qty"><button data-act="pq" data-v="-1" aria-label="Decrease quantity">−</button><output class="pqv" aria-label="Quantity">${s.qty}</output><button data-act="pq" data-v="1" aria-label="Increase quantity">+</button></div>
      <button class="cta" data-act="add">Add to bag</button>
    </div></div>`;
}
export const recentHTML = (ex?: string) => {
  const l = recent
    .filter(x => x !== ex)
    .map(byId)
    .filter((p): p is Piece => !!p)
    .slice(0, 4);
  return l.length
    ? `<section class="sec t0"><div class="wrap"><div class="shead"><h2>Recently viewed</h2></div><div class="row4">${l.map(card).join('')}</div></div></section>`
    : '';
};
