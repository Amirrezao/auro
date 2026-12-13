import type { BagItem } from '../types';
import { art } from '../art/gem';
import { SHIP, optText, totals } from '../core/state';
import { app } from '../core/store';
import { STONES, dateIn, esc, fmt, resolve } from '../data/catalogue';
import { itemRow, sumRows, vBag } from './bag';
import { FIELDS } from './shop';
import { hueVar } from '../data/hue';

/* ---------- checkout ---------- */
const MODE: Record<string, string> = {
  cnum: 'numeric',
  cexp: 'numeric',
  ccvc: 'numeric',
  email: 'email',
  post: 'text',
};
const field = (k: string, full?: number) => {
  const f = FIELDS[k];
  return `<div class="field${full ? ' full' : ''}"><label for="f-${k}">${f[0]}</label><input class="text" id="f-${k}" name="${k}" type="${f[1]}" autocomplete="${f[2]}"${MODE[k] ? ` inputmode="${MODE[k]}"` : ''} value="${esc(app.co.d[k])}"><p class="err" id="e-${k}" hidden></p></div>`;
};
const mini = (i: BagItem) => {
  const p = resolve(i);
  return `<div class="mini"><div class="frame art" style="${hueVar(STONES[p.stone].h)}">${art(p, { metal: i.metal, size: 'thumb' })}</div><div>${p.name}${i.qty > 1 ? ' × ' + i.qty : ''}<small>${optText(i)}</small></div><span>${fmt(p.price * i.qty)}</span></div>`;
};
export function vCheckout() {
  if (!app.bag.length) return vBag();
  const ship = SHIP[app.co.d.ship],
    t = totals(),
    names = ['Delivery', 'Payment', 'Review'];
  let body = '';
  if (app.co.step === 1)
    body = `<h2 class="formh">Where should we send it?</h2><p class="reqnote">All fields are required.</p><form class="form" id="coform" novalidate>${field('name')}${field('email')}${field('addr', 1)}${field('city')}${field('post')}${field('country', 1)}
    <div class="full"><h2 class="formh gap">How should it arrive?</h2><div style="display:grid;gap:10px">${Object.entries(
      SHIP,
    )
      .map(
        ([k, s]) =>
          `<label class="radio"><input type="radio" name="ship" value="${k}" id="f-ship-${k}" ${app.co.d.ship === k ? 'checked' : ''}><div><strong>${s.name}</strong><span>${s.note}</span></div><em>${s.cost ? fmt(s.cost) : 'Free'}</em></label>`,
      )
      .join('')}</div></div>
    <div class="full actions"><button class="cta" type="submit">Continue to payment</button><a class="u" href="#bag">Back to bag</a></div></form>`;
  if (app.co.step === 2)
    body = `<h2 class="formh">Payment</h2><p class="demo">This is a concept store. No payment is taken and nothing you type leaves this page. Please use the sample card rather than a real one.</p>
    <p class="reqnote">All fields are required. The card number and expiry are written as on the card.</p><form class="form" id="coform" novalidate>${field('cname', 1)}${field('cnum', 1)}${field('cexp')}${field('ccvc')}
    <div class="full actions"><button class="cta" type="submit">Review order</button><button class="cta line" type="button" data-act="sample">Fill in the sample card</button><button class="lb" type="button" data-act="step" data-v="1">Back to delivery</button></div></form>`;
  if (app.co.step === 3)
    body = `<h2 class="formh">Check your order</h2>
    <div class="review"><h3>Deliver to</h3><p>${esc(app.co.d.name)}<br>${esc(app.co.d.addr)}, ${esc(app.co.d.city)} ${esc(app.co.d.post)}, ${esc(app.co.d.country)}<br>${esc(app.co.d.email)}</p></div>
    <div class="review"><h3>Delivery</h3><p>${ship.name}. ${ship.note}.${app.bx.gift ? ' Gift wrapped' + (app.bx.note ? ', with the note “' + esc(app.bx.note) + '”' : '') + '.' : ''}</p></div>
    <div class="review"><h3>Payment</h3><p>Card ending ${esc((app.co.d.cnum || '').replace(/\D/g, '').slice(-4))}</p></div>
    <div class="actions"><button class="cta" data-act="place">Place order, ${fmt(t.total)}</button><button class="lb" data-act="step" data-v="1">Change details</button></div>`;
  return `<div class="wrap"><div class="phead"><h1>Checkout</h1></div>
  <ol class="stepper">${names.map((n, i) => `<li${app.co.step === i + 1 ? ' aria-current="step"' : ''}${app.co.step > i + 1 ? ' class="done"' : ''}><b>0${i + 1}</b><span>${n}</span></li>`).join('')}</ol>
  <div class="two"><div>${body}</div><aside class="sum"><h2>Your order</h2>${app.bag.map(mini).join('')}<dl style="margin-top:14px">${sumRows(t)}</dl></aside></div></div>`;
}
export function vConfirmed() {
  /* this view is only drawn once an order exists */
  const o = app.lastOrder!;
  return `<div class="wrap"><div class="done"><h1>Thank you</h1><p>${esc(o.name.split(' ')[0])}, your order <span class="ord">${o.no}</span> is with the atelier. In a real shop, a confirmation would now be on its way to ${esc(o.email)}. This is a concept store, so nothing has been charged and nothing will be sent.</p></div>
    <ol class="tline">
      <li><time>${dateIn(0)}</time><h3>Received</h3><p>Your stone is taken from the safe and booked to a maker.</p></li>
      <li><time>${dateIn(10)}</time><h3>Set</h3><p>The mount is built in your metal and size, and the stone is closed in.</p></li>
      <li><time>${dateIn(16)}</time><h3>Hallmarked</h3><p>The Assay Office tests the gold and strikes the 750 mark.</p></li>
      <li><time>${dateIn(21)}</time><h3>Sent</h3><p>Polished, wrapped and sent, insured, to your door.</p></li>
    </ol>
    <section class="sec t0" style="margin-top:70px"><div class="shead"><h2>Your order</h2><p>${o.ship}. Total ${fmt(o.total)}.</p></div>${o.items.map(i => itemRow(i, 0, false)).join('')}
    <p class="actions" style="margin-top:40px"><a class="cta" href="#collection">Back to the collection</a><button class="lb" data-act="print">Print or save this page</button><a class="u" href="../atelier/#visit">Visit the atelier</a></p></section></div>`;
}
