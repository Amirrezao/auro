import type { BagItem } from '../types';
import { art } from '../art/gem';
import { optText, saved, totals } from '../core/state';
import { app } from '../core/store';
import { STONES, byId, esc, fmt, hrefOf, resolve, short } from '../data/catalogue';
import { card } from './shared';
import { hueVar } from '../data/hue';

/* ---------- saved ---------- */
/** The pieces named in a shared link (?items=a,b,c): only real pieces, once each, at most twelve. */
export const sharedIds = (search: string) =>
  [...new Set((new URLSearchParams(search).get('items') ?? '').split(',').filter(id => byId(id)))].slice(
    0,
    12,
  );
export function vSaved() {
  const shared = typeof location === 'undefined' ? [] : sharedIds(location.search);
  if (shared.length)
    return `<div class="wrap"><div class="phead"><h1>Shared with you</h1><p>${shared.length} ${shared.length === 1 ? 'piece' : 'pieces'} someone picked for you.</p></div>
  <p class="actions" style="margin:0 0 30px"><button class="cta" data-act="saveall">Save ${shared.length === 1 ? 'it' : 'all'} to my saved pieces</button><a class="u" href="#saved">See my own saved pieces</a></p>
  <div class="row4" style="padding-bottom:100px">${shared.map(id => card(byId(id)!)).join('')}</div></div>`;
  /* saved ids are checked against the collection when they load */
  const l = saved.map(id => byId(id)!);
  return `<div class="wrap"><div class="phead"><h1>Saved</h1>${l.length ? `<p>${l.length} ${l.length === 1 ? 'piece' : 'pieces'} kept on this device.</p>` : ''}</div>
  ${l.length ? `<p class="actions" style="margin:0 0 30px"><button class="lb" data-act="sharesaved">Share my saved pieces</button></p><div class="row4" style="padding-bottom:100px">${l.map(card).join('')}</div>` : `<div class="empty"><h2>Nothing saved yet</h2><p>Tap the heart on any piece to keep it here while you decide.</p><a class="cta" href="#collection">Explore the collection</a></div>`}</div>`;
}

/* ---------- bag ---------- */
export const itemRow = (i: BagItem, n: number, ctl = true) => {
  const p = resolve(i);
  return `<div class="item">
  <a class="frame art" href="${hrefOf(i)}" style="${hueVar(STONES[p.stone].h)}" aria-label="${p.name}">${art(p, { metal: i.metal, size: 'thumb' })}</a>
  <div><h3>${p.name}${!ctl && i.qty > 1 ? ' × ' + i.qty : ''}</h3><p class="sub">${short(p)}<br>${optText(i)}</p>
    ${ctl ? `<div class="ctl"><div class="qty"><button data-act="bq" data-n="${n}" data-v="-1" aria-label="Decrease quantity of ${p.name}">−</button><output>${i.qty}</output><button data-act="bq" data-n="${n}" data-v="1" aria-label="Increase quantity of ${p.name}">+</button></div><button class="lb" data-act="rm" data-n="${n}">Remove</button>${i.id === 'bespoke' ? '' : `<button class="lb" data-act="later" data-n="${n}">Save for later</button>`}</div>` : ''}</div>
  <span class="price">${fmt(p.price * i.qty)}</span></div>`;
};
export const sumRows = (t: ReturnType<typeof totals>) =>
  `<dt>Subtotal</dt><dd>${fmt(t.sub)}</dd>${t.disc ? `<dt>AURO10, 10% off</dt><dd>−${fmt(t.disc)}</dd>` : ''}<dt>Delivery</dt><dd>${t.ship ? fmt(t.ship) : 'Free'}</dd><dt class="tot">Total</dt><dd class="tot">${fmt(t.total)}</dd>`;
export function vBag() {
  if (!app.bag.length)
    return `<div class="wrap"><div class="phead"><h1>Bag</h1></div><div class="empty"><h2>Your bag is empty</h2><p>Pieces you add will wait here until you are ready.</p><a class="cta" href="#collection">Explore the collection</a></div></div>`;
  const t = totals();
  return `<div class="wrap"><div class="phead"><h1>Bag</h1></div><div class="two">
    <div>${app.bag.map((i, n) => itemRow(i, n)).join('')}
      <div class="extras">
        <label class="check"><input type="checkbox" switch role="switch" id="gift" ${app.bx.gift ? 'checked' : ''}><span>Gift wrap it, with a handwritten note. Free.</span></label>
        ${app.bx.gift ? `<div class="field"><label for="giftnote">Your note</label><input class="text" id="giftnote" maxlength="120" value="${esc(app.bx.note)}" placeholder="Up to 120 characters"></div>` : ''}
        <div class="field"><label for="promo">Promo code</label>
        ${app.bx.promo ? `<p class="ok">AURO10 applied, 10% off. <button class="lb" data-act="unpromo">Remove</button></p>` : `<div class="promo"><input class="text" id="promo" placeholder="Demo code: AURO10" autocomplete="off"><button class="cta sm" data-act="promo">Apply</button></div><p class="err" id="promo-err" hidden></p>`}</div>
      </div></div>
    <aside class="sum"><h2>Summary</h2><dl>${sumRows(t)}</dl><a class="cta wide" href="#checkout">Checkout</a><p class="note">Prices include VAT. Free resizing and returns for 60 days.</p></aside>
  </div></div>`;
}
