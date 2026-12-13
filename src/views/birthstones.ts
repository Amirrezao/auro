import { app } from '../core/store';
import { BIRTH, bGem, bMini } from '../data/birthstones';
import { P, STONES } from '../data/catalogue';
import { GCOLOF } from '../data/gift-finder';
import { card, hueOf } from './shared';
import { hueVar } from '../data/hue';

/* ---------- birthstones ---------- */
export function bCenter() {
  const b = BIRTH[app.bMonth];
  return `<div class="bcore" style="${hueVar(hueOf(b.s))}">${bGem(b)}</div>`;
}
export function bSide() {
  const b = BIRTH[app.bMonth],
    own = STONES[b.s],
    list = own ? P.filter(p => p.stone === b.s) : P.filter(p => (b.sim || []).includes(p.stone)).slice(0, 4);
  return `<p class="bmonth">${b.m}</p><h2>${b.n}</h2><p class="bt">${b.t}</p><p class="bfact">Hardness ${b.hd} on the Mohs scale</p>
  ${b.also ? `<p class="balso">Also accepted for ${b.m}: ${b.also.join(', ')}.</p>` : ''}
  <h3>${own ? `${b.n} in the collection` : 'Similar colour in the collection'}</h3>${own ? '' : `<p class="note" style="margin:0 0 16px">${b.n} is not in this collection yet. These pieces share its colour.</p>`}
  <div class="row2" style="margin-top:16px">${list.slice(0, 4).map(card).join('')}</div>
  ${GCOLOF[b.s] ? `<p class="bgift"><a class="u" href="#gifts?col=${GCOLOF[b.s]}&who=me">Find a gift in this colour</a></p>` : ''}`;
}
export function vBirth() {
  const ring = BIRTH.map((b, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    return `<button class="bm" data-act="bmonth" data-v="${i}" aria-pressed="${i === app.bMonth}" aria-label="${b.m.slice(0, 3)} (${b.m}), ${b.n}" style="--x:${(50 + 43 * Math.cos(a)).toFixed(2)}%;--y:${(50 + 43 * Math.sin(a)).toFixed(2)}%">${bMini(b)}<span>${b.m.slice(0, 3)}</span></button>`;
  }).join('');
  return `<div class="wrap" data-bm="${app.bMonth}"><div class="phead"><h1>Birthstones</h1><p>Every month has its stone. Choose a month to see its stone, what it is known for, and the pieces made with it. Where lists differ, we follow Jewelers of America, and name the other stones it accepts.</p></div>
  <div class="bwrap"><div class="bring" role="group" aria-label="Choose a month">${ring}<div class="bcenter" id="bcenter">${bCenter()}</div></div>
  <div class="bside" id="bside">${bSide()}</div></div></div>`;
}
