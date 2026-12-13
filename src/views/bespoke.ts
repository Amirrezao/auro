import type { BespokeState, Cut } from '../types';
import { L0, art, gem } from '../art/gem';
import { bespokeDesign, bsUI } from '../core/state';
import { CUTNAME, CUTSHORT, METALS, SIZES, STONES, bProd, dateIn, fmt, short } from '../data/catalogue';
import { mmOf } from '../data/stone-size';
import { roomC } from './shared';
import { hueVar } from '../data/hue';

/* ---------- bespoke ---------- */
/** What the design costs, part by part. The parts add up to the price shown: the stone takes whatever the rounding
    leaves, so nothing is hidden in it. */
export function bsParts(b: BespokeState = bespokeDesign) {
  const p = bProd(b);
  const base = { ring: 900, pendant: 700, earrings: 1100 }[b.type as 'ring' | 'pendant' | 'earrings'] ?? 900;
  const halo = b.halo ? 650 : 0;
  return { total: p.price, base, halo, stone: p.price - base - halo };
}
/** "1.50 ct, about 8.2 × 6.1 mm across" for the weight line */
export const bsSize = (b: BespokeState = bespokeDesign) => {
  const mm = mmOf(b.cut, b.stone, b.ct);
  return b.ct.toFixed(2) + ' ct' + (mm ? `, ${mm}` : '');
};
export const bsBreakHTML = (b: BespokeState = bespokeDesign) => {
  const x = bsParts(b),
    two = b.type === 'earrings';
  const what =
    { ring: 'Ring', pendant: 'Pendant and chain', earrings: 'Pair of drops' }[b.type as 'ring'] ?? 'Ring';
  return `<dl class="bsbreak">
    <div><dt>${what} in ${METALS[b.metal].name.toLowerCase()}, made by hand</dt><dd>${fmt(x.base)}</dd></div>
    <div><dt>${two ? 'Two' : 'The'} ${STONES[b.stone].name.toLowerCase()}${two ? 's' : ''}, ${CUTNAME[b.cut].toLowerCase()}, ${b.ct.toFixed(2)} ct${two ? ' each' : ''}</dt><dd>${fmt(x.stone)}</dd></div>
    ${b.halo ? `<div><dt>Halo of twenty diamonds</dt><dd>${fmt(x.halo)}</dd></div>` : ''}
    <div class="tot"><dt>Total, the price you pay</dt><dd>${fmt(x.total)}</dd></div>
  </dl>`;
};

export function vBespoke() {
  const p = bProd(bespokeDesign),
    st = STONES[bespokeDesign.stone],
    Z = SIZES[bespokeDesign.type],
    noHalo = bespokeDesign.cut === 'emerald' || bespokeDesign.type === 'earrings';
  const B = (g: keyof BespokeState, v: string | number | boolean, t: string, cls = 'pill') =>
    `<button class="${cls}" data-act="bs" data-g="${g}" data-v="${v}" aria-pressed="${String(bespokeDesign[g]) === String(v)}">${t}</button>`;
  const three = bsUI.mode === '3d';
  return `<div class="bsgrid">
    <div class="bstage${three ? (bsUI.busy ? ' p3s busy' : ' p3') : ''}" id="bstage" data-lit style="--c:${roomC(bespokeDesign.stone)}"><div id="bs-art">${art(p)}</div>
      <div class="p3d" id="bs3d" aria-hidden="true"><canvas id="bsc3d"></canvas></div>
      <div class="seg pview bsview" role="group" aria-label="View"><button data-bsview="drawing" aria-pressed="${!three}">Drawing</button><button data-bsview="3d" aria-pressed="${three}">3D</button></div>
      <span class="bhint">${three ? (bespokeDesign.type === 'ring' ? 'Drag to turn the ring' : 'Drag to turn the stone') + (bespokeDesign.halo ? '. The small diamonds are shown simplified' : '') : 'Move across the drawing to turn the stone to the light'}</span><span class="bpr" id="bs-price">${fmt(p.price)}</span></div>
    <div class="pinfo"><p class="crumb">Bespoke</p>
      <h1 style="font-size:clamp(56px,6vw,104px);letter-spacing:-.035em" id="bs-name">${p.name}</h1>
      <p class="sub" id="bs-short">${short(p)}, ${METALS[bespokeDesign.metal].name.toLowerCase()}</p>
      <p class="desc" style="margin-top:22px">Nothing is cut until you approve the drawing, and the price you see is the price you pay.</p>
      <div class="opt"><h2 class="oh"><span>Piece</span></h2><div class="pills">${B('type', 'ring', 'Ring')}${B('type', 'pendant', 'Pendant')}${B('type', 'earrings', 'Drop earrings')}</div></div>
      <div class="opt"><h2 class="oh"><span>Cut</span><strong>${CUTNAME[bespokeDesign.cut]}</strong></h2><div class="cutrow">${(
        Object.keys(CUTNAME) as Cut[]
      )
        .map(
          c =>
            `<button class="cutbtn" data-act="bs" data-g="cut" data-v="${c}" aria-pressed="${bespokeDesign.cut === c}"><svg viewBox="0 0 100 100" aria-hidden="true">${gem(c, bespokeDesign.stone, 50, 50, c === 'cushion' ? 40 : 44, L0)}</svg>${CUTSHORT[c]}</button>`,
        )
        .join('')}</div></div>
      <div class="opt"><h2 class="oh"><span>Stone</span><strong>${st.name}</strong></h2><div class="pills">${Object.entries(
        STONES,
      )
        .map(
          ([k, s]) =>
            `<button class="chip" style="${hueVar(s.h)}" data-act="bs" data-g="stone" data-v="${k}" aria-pressed="${bespokeDesign.stone === k}"><i class="dot"></i>${s.name}</button>`,
        )
        .join('')}</div></div>
      <div class="opt"><label class="oh" for="bs-ct"><span>Weight, ${bespokeDesign.type === 'earrings' ? 'each stone' : 'centre stone'}</span></label><div class="rangeline"><input type="range" id="bs-ct" min="0.5" max="3" step="0.1" value="${bespokeDesign.ct}" aria-describedby="bs-ctv"><output id="bs-ctv" for="bs-ct">${bsSize()}</output></div></div>
      <div class="opt"><label class="check"><input type="checkbox" switch role="switch" id="bs-halo" ${bespokeDesign.halo && !noHalo ? 'checked' : ''} ${noHalo ? 'disabled' : ''}><span>Add a halo of twenty diamonds ${noHalo ? '(rings and pendants, not with the emerald cut)' : '(+' + fmt(650) + ')'}</span></label></div>
      <div class="opt"><h2 class="oh"><span>Metal</span><strong>${METALS[bespokeDesign.metal].name}, 18 carat</strong></h2><div class="pills">${Object.entries(
        METALS,
      )
        .map(
          ([k, m]) =>
            `<button class="swatch" data-act="bs" data-g="metal" data-v="${k}" aria-pressed="${bespokeDesign.metal === k}"><i style="background:linear-gradient(135deg,${m.c[0]},${m.c[1]} 55%,${m.c[2]})"></i>${m.name}</button>`,
        )
        .join('')}</div></div>
      ${Z ? `<div class="opt"><h2 class="oh"><span>${Z.label}</span>${bespokeDesign.type === 'ring' ? '<button class="lb" data-act="sizeguide">Size guide</button>' : ''}</h2><div class="pills">${Z.v.map(v => B('size', v, v, 'size')).join('')}</div></div>` : ''}
      <div class="opt"><h2 class="oh"><span>The price</span></h2><div id="bs-break">${bsBreakHTML()}</div></div>
      <div class="buy"><button class="cta" data-act="bsadd">Add to bag</button></div>
      <p class="bsshare"><button class="lb" data-act="bsshare">Share this design</button><span>The link opens it exactly as it is now.</span></p>
      <p class="ready">Bespoke pieces take about five weeks. Yours would be ready by <b>${dateIn(35)}</b></p>
      <p class="vh" aria-live="polite" id="bs-live"></p>
    </div></div>`;
}
