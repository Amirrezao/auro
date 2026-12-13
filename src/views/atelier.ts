import { c4 } from '../core/state';
import { C4, c4SVG } from './shop';
import { picture } from '../ui/picture';
import { HOURS } from '../data/visit';

/* ---------- atelier ---------- */
function c4HTML() {
  const R = (k: string, l: string, max: number, val: number, out: string, txt: string, step = 1, min = 0) =>
    `<div><label for="c4-${k}">${l}<output id="c4o-${k}">${out}</output></label><input type="range" id="c4-${k}" data-c4="${k}" min="${min}" max="${max}" step="${step}" value="${val}"><p id="c4t-${k}">${txt}</p></div>`;
  return `<div class="four" data-lit><div class="frame gemwrap" id="gemwrap"><div id="c4-art">${c4SVG()}</div><div id="gemposter" aria-hidden="true">${picture('gem-poster', { size: 'stage', lazy: true, alt: '' })}</div><canvas id="gem3d" aria-hidden="true"></canvas><p class="gemcap"><span id="gemmm">${(6.5 * Math.cbrt(c4.ct)).toFixed(1)} mm across</span><span class="gemhint">Drag to turn the stone</span></p></div><div class="ctl">
    ${R('cut', 'Cut', 3, c4.cut, C4.cut[c4.cut], C4.cutT[c4.cut])}
    ${R('col', 'Colour', 9, c4.col, C4.col[c4.col], C4.colT(c4.col))}
    ${R('cla', 'Clarity', 4, c4.cla, C4.cla[c4.cla], C4.claT[c4.cla])}
    ${R('ct', 'Carat', 3, c4.ct, c4.ct.toFixed(2) + ' ct', 'Carat is weight, not size. Doubling the weight adds only a quarter to the width.', 0.05, 0.3)}
    <fieldset class="gshape" id="c4-shape" hidden><legend>Shape</legend><div class="seg">${(
      ['round', 'oval', 'cushion', 'emerald', 'pear'] as const
    )
      .map(
        (k, i) =>
          `<label><input class="sr" type="radio" name="gshape" value="${k}"${i ? '' : ' checked'}><span>${k[0].toUpperCase() + k.slice(1)}</span></label>`,
      )
      .join(
        '',
      )}</div><p>The same weight in five shapes. A step-cut emerald shows long flashes; the brilliants break light into sparkle.</p></fieldset>
    <fieldset class="gshape" id="c4-light" hidden><legend>Light</legend><div class="seg">${(
      [
        ['day', 'Daylight studio'],
        ['candle', 'Candlelight'],
      ] as const
    )
      .map(
        ([k, l], i) =>
          `<label><input class="sr" type="radio" name="glight" value="${k}"${i ? '' : ' checked'}><span>${l}</span></label>`,
      )
      .join(
        '',
      )}</div><p>Broad, even light shows brilliance; a few small flames show fire, the flashes of colour.</p></fieldset>
    <fieldset class="gshape" id="c4-metal" hidden><legend>Setting</legend><div class="seg">${(
      [
        ['', 'Loose'],
        ['yellow', 'Yellow gold'],
        ['white', 'White gold'],
        ['rose', 'Rose gold'],
      ] as const
    )
      .map(
        ([k, l], i) =>
          `<label><input class="sr" type="radio" name="gmetal" value="${k}"${i ? '' : ' checked'}><span>${l}</span></label>`,
      )
      .join(
        '',
      )}</div><p>Four claws in 18-carat gold, made around the shape you chose. Gold's colour is how it reflects: red and green strongly, blue less.</p></fieldset>
    <p class="arline" id="c4-arline" hidden><button class="lb" id="c4-ar" type="button"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5 3.5 6v8L10 17.5 16.5 14V6z"/><path d="M3.5 6 10 9.5 16.5 6M10 9.5v8"/></svg>See it at true size</button><span>Opens in AR on your iPhone or iPad: the ring you chose, at its real size, on the table in front of you.</span></p>
  </div></div>`;
}
export function vAtelier() {
  const mark = (inner: string) => `<svg viewBox="0 0 92 92" aria-hidden="true">${inner}</svg>`;
  return `<div class="wrap"><div class="phead"><h1>Atelier</h1><p>Auro takes its name from aurum, the Latin word for gold, the metal every piece here begins in. The workshop is four benches, one window and a rule that no piece leaves until its maker would wear it.</p><p class="atl-book"><a class="cta" href="./#visit">Book a visit</a></p></div>
  <div class="story"><div class="frame scene">${picture('parcel-papers', { size: 'cover', cls: 'photo', alt: 'Sapphires, rubies and diamonds in opened parcel papers', lazy: true })}</div>
    <div><p>Gem dealers carry loose stones folded in sheets of pale blue paper, with the weight and cut pencilled on the flap. Every piece here begins as one of those parcels, opened on the bench and turned under the lamp until the stone shows what it wants to be.</p>
    <p>The cutter chooses the shape that loses the least stone and returns the most light. The setter raises the claws by hand. One maker follows each piece from the first cut to the final polish.</p></div></div>
  <section class="sec"><div class="shead"><h2>How a diamond is graded</h2><p>Four measures set a diamond's price. Move each one and watch what it does to the stone.</p></div>${c4HTML()}</section>
  <section class="sec t0"><div class="shead"><h2>How a piece is made</h2><p>Four stages, about three weeks, one maker from start to finish.</p></div>
  <ol class="steps">
    <li><h3>Sourced</h3><p>Rough is bought from named mines. Each stone keeps its origin and an independent grading report.</p></li>
    <li><h3>Cut</h3><p>The cutter chooses the shape that loses the least stone and returns the most light.</p></li>
    <li><h3>Set</h3><p>Claws and collets are raised by hand from 18-carat gold and closed over the stone under a loupe.</p></li>
    <li><h3>Hallmarked</h3><p>The piece is assayed and stamped 750, the mark for 18-carat gold, before its final polish.</p></li>
  </ol></section></div>
  <section class="band"><div class="wrap">
    <div><h2>The marks inside every piece</h2><p>A maker's mark, the fineness in parts per thousand, and the office that tested it. They are struck small enough to hide inside a ring.</p></div>
    <div class="marks">
      ${mark('<ellipse cx="46" cy="46" rx="40" ry="28" fill="none" stroke="#F2F1EE" stroke-width="1.5"/><text x="46" y="57" text-anchor="middle" font-family="Instrument Serif,serif" font-style="italic" font-size="32" fill="#F2F1EE">Az</text>')}
      ${mark('<polygon points="18,14 74,14 86,26 86,66 74,78 18,78 6,66 6,26" fill="none" stroke="#F2F1EE" stroke-width="1.5"/><text x="46" y="57" text-anchor="middle" font-family="Instrument Serif,serif" font-size="30" fill="#F2F1EE">750</text>')}
      ${mark('<circle cx="46" cy="46" r="36" fill="none" stroke="#F2F1EE" stroke-width="1.5"/><text x="46" y="55" text-anchor="middle" font-family="Instrument Serif,serif" font-size="25" fill="#F2F1EE">LDN</text>')}
    </div>
  </div></section>
  <section class="sec" id="visit"><div class="wrap"><div class="shead"><h2>Visit the atelier</h2><p>By appointment, ${HOURS}. Come to talk, to be measured, or to collect a piece.</p></div>
    <div class="visitapp" id="visit-app"><noscript><p>Booking needs JavaScript.</p></noscript></div></div></section>
  <section class="sec t0"><div class="wrap"><p><a class="cta" href="#collection">Explore the collection</a></p></div></section>`;
}
