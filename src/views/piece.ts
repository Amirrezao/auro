import { app } from '../core/store';
import type { Piece } from '../types';
import { art } from '../art/gem';
import { selections } from '../core/state';
import { CUTNAME, P, STONES, TYPES, dateIn, fmt, short } from '../data/catalogue';
import { card, heartBtn, initSel, optsHTML, recentHTML, roomC } from './shared';
import { mmOf } from '../data/stone-size';
import { hueVar } from '../data/hue';

const stoneMM = (p: Piece) => {
  const ct = centreCt(p);
  const mm = ct ? mmOf(p.cut, p.stone, ct) : null;
  return mm ? `, about ${mm} across` : '';
};

/* ---------- product ---------- */
/** The weight of the centre stone, when the piece has one (a cluster or a line of stones gives only a total). */
export const centreCt = (p: Piece): number | null =>
  /total/.test(p.ct) ? null : parseFloat(p.ct.replace(/^\d+\s*×\s*/, ''));

export function vPiece(p: Piece) {
  initSel('pdp', p);
  const st = STONES[p.stone];
  const more = P.filter(q => q.id !== p.id && q.stone === p.stone)
    .concat(P.filter(q => q.id !== p.id && q.stone !== p.stone && q.type === p.type))
    .slice(0, 4);
  return `<div class="pdp">
    <div class="pstage zoom${selections.pdp.velvet ? ' velvet' : ''}${app.light === 'candle' ? ' candle' : ''}" data-lit id="pstage" style="${hueVar(st.h)};--c:${roomC(p.stone)}"><div class="art" data-art="pdp">${art(p, { metal: selections.pdp.metal, size: 'stage', first: true })}<div class="lightsw" role="group" aria-label="Lighting"><button data-act="light" data-v="day" aria-pressed="${app.light === 'day'}"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.6"/><path d="M10 1.8v2.4M10 15.8v2.4M1.8 10h2.4M15.8 10h2.4M4.2 4.2l1.7 1.7M14.1 14.1l1.7 1.7M4.2 15.8l1.7-1.7M14.1 5.9l1.7-1.7"/></svg>Daylight</button><button data-act="light" data-v="candle" aria-pressed="${app.light === 'candle'}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2c2 2.4 2.6 3.9 2.6 5.2a2.6 2.6 0 0 1-5.2 0c0-1.3.6-2.8 2.6-5.2z"/><path d="M7.6 11.6h4.8v6.2H7.6z"/></svg>Candlelight</button></div></div><div class="loupe" hidden><div></div></div>${
      centreCt(p) ? `<div class="p3d" id="p3d" aria-hidden="true"><canvas id="pc3d"></canvas></div>` : ''
    }
      <div class="under">${
        centreCt(p)
          ? `<div class="seg pview" role="group" aria-label="View"><button data-view="photo" aria-pressed="true">Photograph</button><button data-view="3d" aria-pressed="false"><span class="long">Centre stone in </span>3D</button></div>`
          : ''
      }<span class="loupehint">Move over the piece to look through the loupe</span><div class="seg" role="group" aria-label="Background"><button data-act="bg" data-v="1" aria-pressed="${!!selections.pdp.velvet}">Colour room</button><button data-act="bg" data-v="0" aria-pressed="${!selections.pdp.velvet}">Gallery white</button></div></div></div>
    <div class="pinfo"><p class="crumb"><a href="#collection">Collection</a> / ${TYPES[p.type]}</p>
      <div class="ptitle"><h1>${p.name}</h1>${heartBtn(p)}</div><p class="sub">${short(p)}</p>
      <span class="bigpr">${fmt(p.price)}</span><p class="desc">${p.desc}</p>
      ${optsHTML(p, 'pdp')}
      <p class="ready">Order today and it leaves the atelier by <b>${dateIn(21)}</b></p>
      <div class="acc">
        <details open><summary>Stone and setting</summary><div><table class="spec"><tbody>
          <tr><th>Stone</th><td>${st.name}. ${st.note}.</td></tr><tr><th>Cut</th><td>${CUTNAME[p.cut]}</td></tr><tr><th>Weight</th><td>${p.ct}${stoneMM(p)}</td></tr><tr><th>Setting</th><td>${p.setting}</td></tr><tr><th>Hallmark</th><td>750, London Assay Office</td></tr>
        </tbody></table></div></details>
        <details><summary>Care</summary><div>Wash in warm water with a drop of mild soap and dry with a soft cloth. Take it off for the gym, the garden and the sea. Bring it back once a year and we will check the claws and polish it for free.</div></details>
        <details><summary>Delivery and returns</summary><div>Made to order in about three weeks, then sent by insured courier in 2 to 4 working days. Return it unworn within 60 days for a full refund. Engraved pieces can be resized but not returned.</div></details>
      </div>
    </div>
    <div class="pbar" id="pbar" data-opts="pdp"><div><b>${p.name}</b><span>${fmt(p.price)}</span></div><button class="cta" data-act="add">Add to bag</button></div></div>
  <section class="sec"><div class="wrap"><div class="shead"><h2>Also consider</h2></div><div class="row4">${more.map(card).join('')}</div></div></section>${recentHTML(p.id)}`;
}
