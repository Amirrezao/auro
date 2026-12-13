import { app } from '../core/store';
import { fmt, stoneImg } from '../data/catalogue';
import { picture } from '../ui/picture';
import { GICON, GOCC, GIFT_QUESTIONS, GWHO, giftPick } from '../data/gift-finder';
import { card, hueOf } from './shared';
import { hueVar } from '../data/hue';

/* ---------- gift finder ---------- */
export function vGifts() {
  const steps = GIFT_QUESTIONS.map(
    (_g, i) =>
      `<li${i === app.gf.step ? ' aria-current="step"' : ''}${i < app.gf.step ? ' class="done"' : ''}><b>0${i + 1}</b><span>${['Who', 'Occasion', 'Budget', 'Colour'][i]}</span></li>`,
  ).join('');
  let body;
  if (app.gf.step < GIFT_QUESTIONS.length) {
    const g = GIFT_QUESTIONS[app.gf.step];
    body = `<h2 class="gq" tabindex="-1">${g.q}</h2><div class="gopts${g.o.length > 4 ? ' six' : ''}">${g.o.map(([v, t, sub]) => `<button class="gopt" data-act="gift" data-v="${v}" aria-pressed="${app.gf[g.k] === v}" style="${hueVar(hueOf(GICON[v]))}"><span class="gimg">${picture(stoneImg(GICON[v]), { size: 'core', cls: 'photo' })}</span><strong>${t}</strong><span>${sub}</span></button>`).join('')}</div>
    ${app.gf.step > 0 ? '<p class="gback"><button class="lb" data-act="giftback">Back to the previous question</button></p>' : ''}`;
  } else {
    const r = giftPick();
    body = `<h2 class="gq" tabindex="-1">${app.gf.more ? 'Three more' : 'Three'} pieces for ${GWHO[app.gf.who!]}, for ${GOCC[app.gf.occ!]}</h2>
    <div class="row3">${r.map(x => `<div class="gres">${card(x.p)}<ul class="why">${x.why.map(w => `<li>${w}</li>`).join('')}</ul><button class="cta sm" data-act="giftadd" data-v="${x.p.id}">Add to bag, ${fmt(x.p.price)}</button></div>`).join('')}</div>
    <p class="actions">${app.gf.more ? '<button class="cta" data-act="giftless">Back to the first three</button>' : '<button class="cta" data-act="giftmore">Show three more</button>'}<button class="lb" data-act="giftshare">Share these picks</button><button class="lb" data-act="giftreset">Start again</button><a class="u" href="#collection">See the whole collection</a></p>`;
  }
  return `<div class="wrap"><div class="phead"><h1>Gifts</h1><p>Four quick questions, then three pieces chosen for the person you have in mind.</p></div>
  <ol class="stepper">${steps}</ol><div id="gbody">${body}</div></div><div style="height:110px"></div>`;
}
