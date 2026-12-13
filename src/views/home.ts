import { BIRTH, bMini } from '../data/birthstones';
import type { PieceType } from '../types';
import { P, STONES, TYPES, byId, fmt, stoneImg } from '../data/catalogue';
import { editorial, recentHTML, roomC } from './shared';
import { imageId, picture } from '../ui/picture';
import { hueVar } from '../data/hue';

/* ---------- home ---------- */
/* Every kind of piece, near the top: the three rooms below show rings first, and a first visit should not conclude
   that rings are all there is. Each tile opens the whole collection of that kind, never a narrower slice. */
const KINDS: [PieceType, string][] = [
  ['ring', 'carmine'],
  ['pendant', 'lune'],
  ['earrings', 'aurore'],
  ['bracelet', 'jardin'],
];
function kinds() {
  return `<section class="kinds" aria-labelledby="kinds-h"><div class="wrap"><h2 id="kinds-h" class="vh">Shop by piece</h2><ul class="kind4">${KINDS.map(
    ([t, id]) => {
      const list = P.filter(p => p.type === t),
        f = byId(id)!,
        from = Math.min(...list.map(p => p.price));
      return `<li><a class="kind" href="#collection?type=${t}" style="${hueVar(STONES[f.stone].h)}"><span class="kframe">${picture(imageId(f.id), { size: 'card', cls: 'photo', alt: '' })}</span><strong>${TYPES[t]}</strong><span class="kmeta">${list.length} ${list.length === 1 ? 'piece' : 'pieces'}, from ${fmt(from)}</span></a></li>`;
    },
  ).join('')}</ul></div></section>`;
}
function room(k: string, no: string, line: string, feature: string, extra = '') {
  const s = STONES[k],
    list = P.filter(p => p.stone === k),
    f = byId(feature)!;
  return `<section class="room" id="room-${k}" style="--c:${roomC(k)}">
    <div class="txt"><div><p class="no">${no}</p><h2>${s.name}</h2><p class="line">${line}</p>${extra}</div>
      <ul class="list">${list.map(p => `<li><a href="#piece-${p.id}">${p.name}<span>${fmt(p.price)}</span></a></li>`).join('')}</ul></div>
    <a class="pic" href="#piece-${feature}" aria-label="${f.name}">${picture(imageId(f.id), { size: 'room', cls: 'main photo' })}${picture(stoneImg(k), { size: 'loose', cls: 'loose photo' })}</a>
  </section>`;
}
export function vHome() {
  const suite = ['solenne', 'verdant', 'jardin'].map(byId);
  return `<section class="hero"><div class="wrap">
    <h1 class="word" aria-label="Auro">${'Auro'
      .split('')
      .map(c => `<span aria-hidden="true">${c}</span>`)
      .join('')}</h1>
    <a class="hring" href="#bespoke">${picture('auro-ring', { size: 'hero', first: true, alt: 'The Auro ring: a pear-shaped yellow diamond in a halo of white diamonds on a split yellow gold band' })}<span class="hcap">The Auro ring, made to commission</span></a>
    <div class="hmeta"><p>Fine jewellery cut and set by hand in a small London atelier.</p><a class="cta" href="#collection">Explore the collection</a><p>The 2026 collection: twelve pieces, six stones.</p></div>
  </div></section>
  ${kinds()}${recentHTML()}
  <section class="state"><div class="wrap"><p>We work with six stones and one rule: <em>no piece leaves the bench until its maker would wear it.</em></p><p class="by">The Auro atelier, London</p></div></section>
  ${room('emerald', 'Room one', 'Colombian green, cut shallow so the colour reaches the surface. The suite of three is cut from a single parcel of rough.', 'solenne', `<div class="acts"><button class="cta light sm suite" data-act="suite">Add the suite, ${fmt(suite.reduce((n, p) => n + p!.price, 0))}</button></div>`)}
  ${room('ruby', 'Room two', 'Unheated red, with a soft inner fire that holds in low light.', 'vesper')}
  ${room('sapphire', 'Room three', 'Cornflower and royal blue, bright even at dusk.', 'marea')}
  <section class="sec"><div class="wrap"><div class="shead"><h2>Six stones</h2><p>Each bought as rough and cut for this collection. Choose one to see every piece it appears in.</p></div>
    <div class="stones6">${Object.entries(STONES)
      .map(
        ([k, s]) =>
          `<button class="stone6" data-act="stone" data-v="${k}" style="${hueVar(s.h)}"><span class="sframe">${picture(stoneImg(k), { size: 'stone', cls: 'photo', lazy: true })}</span><strong>${s.name}</strong><span class="snote">${s.note}</span><span class="scount">${P.filter(p => p.stone === k).length} ${P.filter(p => p.stone === k).length === 1 ? 'piece' : 'pieces'}</span></button>`,
      )
      .join('')}</div>
  </div></section>
  <section class="sec t0"><div class="wrap"><div class="shead"><h2>The index</h2><p>Every piece in the collection. Each is made to order in about three weeks.</p></div>${editorial(P)}</div></section>
  <section class="journey" id="journey">
    <div class="wrap"><div class="jhead"><h2>Rough <em>to</em> ring</h2><p>How one Colombian emerald became the Solenne ring, in four stages.</p></div></div>
    <div class="wrap jgrid">
      <div class="jstage" id="jstage" data-step="0" data-lit>
        <div class="jlayer" data-l="0">${picture('journey-rough', { size: 'journey', cls: 'photo', alt: 'A rough emerald crystal in white calcite' })}</div>
        <div class="jlayer" data-l="1">${picture('stone-emerald', { size: 'journey', cls: 'photo', alt: 'The emerald, cut to a cushion' })}</div>
        <div class="jlayer" data-l="2">${picture('journey-setting', { size: 'journey', cls: 'photo', alt: 'The empty gold mount with open claws' })}</div>
        <div class="jlayer" data-l="3">${picture('solenne', { size: 'journey', cls: 'photo', alt: 'The finished Solenne ring' })}</div>
        
      </div>
      <div class="jsteps">
        <article class="jstep on" data-i="0"><p class="jnum">Stage one</p><h3>The rough</h3><p>A crystal of 5.8 carats arrives from the Muzo mine, frosted on the outside and green all the way through. The cutter studies it under a lamp for two days before touching it.</p><p class="jmeta">Muzo, Colombia. 5.8 ct of rough.</p></article>
        <article class="jstep" data-i="1"><p class="jnum">Stage two</p><h3>The cut</h3><p>Facet by facet, the crystal is ground on a cast-iron wheel. More than half of it is lost to bring the green to the surface. What remains weighs 2.40 carats.</p><p class="jmeta">Cushion cut. 2.40 ct.</p></article>
        <article class="jstep" data-i="2"><p class="jnum">Stage three</p><h3>The setting</h3><p>The mount is raised by hand from 18-carat gold. Four claws are filed, bent over the edge of the stone and closed under a loupe, a tenth of a millimetre at a time.</p><p class="jmeta">18-carat yellow gold. Four claws.</p></article>
        <article class="jstep" data-i="3"><p class="jnum">Stage four</p><h3>The ring</h3><p>Two trapezoid diamonds and a line of pavé finish the Solenne ring. It is hallmarked in London and leaves the workshop three weeks after the first cut.</p><p><a class="cta light" href="#piece-solenne">See the Solenne ring</a></p></article>
      </div>
    </div>
  </section>
  <section class="sec"><div class="wrap"><div class="shead"><h2>Made around you</h2><p>Three ways to find the right piece: a gift in four questions, the stone of your month, or a design of your own.</p></div>
    <div class="trio3">
      <a class="tile" href="#gifts" style="--c:${roomC('ruby')}"><div class="tvis"><div class="tgems">${['ruby', 'emerald', 'sapphire', 'diamond'].map(k => `${picture(stoneImg(k), { size: 'mini', cls: 'photo', lazy: true })}`).join('')}</div></div><h3>Find a gift</h3><p>Four questions about who it is for, then three pieces chosen for them.</p><span class="go">Start</span></a>
      <a class="tile" href="#birthstones" style="--c:${roomC('amethyst')}"><div class="tvis"><div class="tmonths">${BIRTH.map(b => `<span>${bMini(b)}${b.m.slice(0, 3)}</span>`).join('')}</div></div><h3>Birthstones</h3><p>Twelve months, twelve stones. See yours and the pieces made with it.</p><span class="go">Find yours</span></a>
      <a class="tile" href="#bespoke" style="--c:${roomC('emerald')}" data-lit><div class="tvis"><div class="tcuts">${(['round', 'oval', 'cushion', 'emerald', 'pear'] as const).map(c => picture(`cut-${c}` as const, { size: 'mini', cls: 'photo', lazy: true, alt: '' })).join('')}</div></div><h3>Bespoke</h3><p>Choose the piece, cut, stone, weight and gold. The drawing and price update live.</p><span class="go">Design yours</span></a>
    </div></div></section>
  <section class="quote"><div class="wrap"><p>A stone should look as if it had always been in its setting.</p><p class="by">From the bench notes</p></div></section>
  <section class="sec"><div class="wrap"><div class="prom">
    <div><h3>Resized for free</h3><p>Any ring adjusted within 60 days of delivery, as often as it takes.</p></div>
    <div><h3>Graded and certified</h3><p>Every centre stone arrives with an independent grading report and its origin.</p></div>
    <div><h3>Insured to your door</h3><p>Tracked courier in 2 to 4 working days, covered for full value.</p></div>
  </div></div></section>`;
}
