import { L0, gem } from '../art/gem';
import { c4, filtersQuery } from '../core/state';
import { app } from '../core/store';
import { CUSTOM, P, fmt } from '../data/catalogue';
import { appliedHTML, gridHTML } from './collection';

/* ---------- shared pieces ---------- */
/* ---------- views ---------- */
export function listed() {
  let l = P.filter(
    p =>
      (app.flt.type === 'all' || p.type === app.flt.type) &&
      (app.flt.stone === 'all' || p.stone === app.flt.stone) &&
      p.price <= app.flt.max,
  );
  if (app.flt.sort === 'low') l = [...l].sort((a, b) => a.price - b.price);
  if (app.flt.sort === 'high') l = [...l].sort((a, b) => b.price - a.price);
  return l;
}
/** How many pieces a choice would give, with every other filter as it is now. Zero means a dead end. */
export function countFor(g: 'type' | 'stone', v: string) {
  const f = { ...app.flt, [g]: v };
  return P.filter(
    p =>
      (f.type === 'all' || p.type === f.type) &&
      (f.stone === 'all' || p.stone === f.stone) &&
      p.price <= f.max,
  ).length;
}
/** The lowest price limit (in the slider's steps) that shows anything with the type and stone as they are. */
export function raiseTo() {
  const l = P.filter(
    p =>
      (app.flt.type === 'all' || p.type === app.flt.type) &&
      (app.flt.stone === 'all' || p.stone === app.flt.stone),
  );
  if (!l.length) return null;
  const low = Math.min(...l.map(p => p.price));
  return Math.min(9000, Math.max(1500, Math.ceil(low / 250) * 250));
}
export const maxLabel = () => (app.flt.max >= 9000 ? 'Any price' : 'Up to ' + fmt(app.flt.max));
export function updGrid() {
  const l = listed();
  document.getElementById('grid')!.innerHTML = gridHTML(l);
  document.getElementById('cnt')!.textContent = l.length + (l.length === 1 ? ' piece' : ' pieces');
  document.getElementById('maxv')!.textContent = maxLabel();
  /* the choices follow what is left: counts on every chip, and a chip that would give nothing is switched off */
  document.querySelectorAll<HTMLButtonElement>('[data-act="flt"]').forEach(b => {
    const n = countFor(b.dataset.g as 'type' | 'stone', b.dataset.v!);
    const c = b.querySelector('[data-cnt]');
    if (c) c.textContent = String(n);
    b.disabled = n === 0 && b.getAttribute('aria-pressed') !== 'true';
  });
  const a = document.getElementById('applied');
  if (a) a.outerHTML = appliedHTML();
  const m = document.getElementById('max') as HTMLInputElement | null;
  if (m && +m.value !== app.flt.max) m.value = String(app.flt.max);
}
/** Writes the current filters into the address without a new history entry, so reload and sharing keep them. */
export function showFilters() {
  history.replaceState(history.state, '', location.pathname + filtersQuery(app.flt) + location.hash);
}
/** Checkout fields: label, input type, autocomplete, error message. */
export const FIELDS: Record<string, [string, string, string, string]> = {
  name: ['Full name', 'text', 'name', 'Enter your full name'],
  email: ['Email', 'email', 'email', 'Enter an email like name@example.com'],
  addr: ['Address', 'text', 'street-address', 'Enter your street address'],
  city: ['Town or city', 'text', 'address-level2', 'Enter your town or city'],
  post: ['Postcode', 'text', 'postal-code', 'Enter your postcode'],
  country: ['Country', 'text', 'country-name', 'Enter your country'],
  cname: ['Name on card', 'text', 'off', 'Enter the name on the card'],
  cnum: ['Card number', 'text', 'off', 'Enter a card number of 12 to 19 digits'],
  cexp: ['Expiry (MM/YY)', 'text', 'off', 'Enter the expiry as MM/YY'],
  ccvc: ['Security code', 'text', 'off', 'Enter the 3 or 4 digit code'],
};
/* the four Cs */
export const C4 = {
  cut: ['Fair', 'Good', 'Very good', 'Excellent'],
  col: ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'],
  cla: ['FL', 'VVS1', 'VS1', 'SI1', 'I1'],
  cutT: [
    'Light leaks out through the base, so the stone looks glassy.',
    'Most light returns, with a few dull zones.',
    'Bright, with lively contrast between the facets.',
    'Nearly all the light returns through the crown. It is the only grade Auro sets.',
  ],
  colT: (i: number) =>
    i < 3
      ? 'Colourless. The rarest band.'
      : i < 7
        ? 'Near colourless. It reads white once set in gold.'
        : 'A faint warmth you can see beside a whiter stone.',
  claT: [
    'Flawless under 10× magnification.',
    'Inclusions so slight that a grader struggles to find them.',
    'Minor inclusions, invisible to the naked eye.',
    'Inclusions a grader finds easily at 10×.',
    'Inclusions you can see without a loupe.',
  ],
  inc: [
    [0.1, -0.2, 2],
    [-0.25, 0.12, 1.6],
    [0.3, 0.2, 2.4],
    [-0.08, 0.32, 1.4],
    [-0.34, -0.22, 2],
    [0.18, -0.4, 1.5],
    [0.02, 0.05, 2.6],
    [0.42, -0.05, 1.6],
    [-0.2, -0.42, 1.4],
    [-0.45, 0.05, 1.8],
    [0.26, 0.42, 1.5],
    [-0.12, -0.05, 1.2],
  ],
};
export function c4SVG() {
  const i = c4.col,
    warm = i >= 3;
  CUSTOM.c4 = {
    h: warm ? 48 : 214,
    s: warm ? 10 + (i - 3) * 7 : 22 - 5 * i,
    l: 83 - i * 0.7,
    amp: [5, 8, 11, 14][c4.cut],
    fire: warm ? 0 : [6, 16, 26, 38][c4.cut],
  };
  const r = 92 * Math.cbrt(c4.ct),
    n = [0, 1, 3, 6, 12][c4.cla],
    mm = (6.5 * Math.cbrt(c4.ct)).toFixed(1);
  let inc = '';
  for (let k = 0; k < n; k++) {
    const q = C4.inc[k];
    inc += `<circle cx="${(200 + r * q[0]).toFixed(1)}" cy="${(180 + r * q[1]).toFixed(1)}" r="${(q[2] * (c4.cla === 4 ? 1.6 : 1)).toFixed(1)}" fill="rgba(30,30,50,.6)"/>`;
  }
  const y = 180 + r + 34;
  return `<svg viewBox="0 0 400 400" role="img" aria-label="A round diamond, ${c4.ct.toFixed(2)} carats, colour ${C4.col[i]}, clarity ${C4.cla[c4.cla]}, ${C4.cut[c4.cut].toLowerCase()} cut">${gem('round', 'c4', 200, 180, r, L0)}${inc}
    <path d="M${200 - r},${y} H${200 + r} M${200 - r},${y - 6} V${y + 6} M${200 + r},${y - 6} V${y + 6}" stroke="#585C78" stroke-width="1.2" fill="none"/>
    <text x="200" y="${y + 24}" text-anchor="middle" font-family="Hanken Grotesk,Arial,sans-serif" font-size="15" fill="#585C78">${mm} mm</text></svg>`;
}
