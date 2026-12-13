import type { Piece } from '../types';
import { enabled, supported } from '../fx/haptics';
import { art } from '../art/gem';
import { curKey } from '../core/links';
import { selections, count, optText, saved, totals } from '../core/state';
import { app } from '../core/store';
import { langSelect } from '../core/lang';
import {
  CUR,
  CUTNAME,
  METALS,
  P,
  RINGTAB,
  STONES,
  TYPES,
  esc,
  fmt,
  resolve,
  short,
  stoneImg,
} from '../data/catalogue';
import { szMeasure } from '../features/ring-sizer';
import { snd } from '../fx/sound';
import { optsHTML } from '../views/shared';
import { picture } from './picture';
import { hueVar } from '../data/hue';

/* ---------- overlays ---------- */
export function drawerHTML() {
  if (!app.bag.length)
    return `<h2>Bag</h2><p class="muted" style="padding:20px 0 26px">Your bag is empty.</p><a class="cta" href="#collection" style="align-self:flex-start">Explore the collection</a>`;
  const t = totals();
  return `<h2>Bag</h2><div class="dlist">${app.bag
    .map((i, n) => {
      const p = resolve(i);
      return `<div class="ditem"><div class="frame art" style="${hueVar(STONES[p.stone].h)}">${art(p, { metal: i.metal, size: 'thumb' })}</div><div><strong>${p.name}</strong><small>${optText(i)}</small><div class="ctl"><div class="qty"><button data-act="bq" data-n="${n}" data-v="-1" aria-label="Decrease quantity of ${p.name}">−</button><output>${i.qty}</output><button data-act="bq" data-n="${n}" data-v="1" aria-label="Increase quantity of ${p.name}">+</button></div><button class="lb" data-act="rm" data-n="${n}">Remove</button></div></div><span>${fmt(p.price * i.qty)}</span></div>`;
    })
    .join('')}</div>
  <div class="dfoot"><div class="line"><span>Subtotal</span><span>${fmt(t.sub)}</span></div><a class="cta wide" href="#checkout">Checkout</a><a class="cta line wide" href="#bag">View bag</a></div>`;
}
export function menuHTML() {
  const h = curKey(),
    c = (x: string) =>
      h === x ||
      (x === 'collection' && h.startsWith('piece-')) ||
      (x === 'journal' && h.startsWith('journal-'))
        ? ' aria-current="page"'
        : '';
  const L = (x: string, t: string, n?: number) =>
    `<a href="#${x}"${c(x)}>${t}${n != null ? `<span class="count">${n}</span>` : ''}</a>`;
  return `<div class="mtop"><span class="mark">Auro</span></div>
  <div class="mgrid"><nav class="mlinks" aria-label="Main">${L('home', 'Home')}${L('collection', 'Collection')}${L('bespoke', 'Bespoke')}${L('gifts', 'Gifts')}${L('birthstones', 'Birthstones')}${L('journal', 'Journal')}${L('atelier', 'Atelier')}${L('saved', 'Saved', saved.length)}${L('bag', 'Bag', count())}</nav>
    <div class="mside"><div class="mgem">${picture(stoneImg('emerald'), { size: 'mini', cls: 'photo' })}</div>
      <div class="mtools"><button class="cta" data-act="search">Search</button><button class="cta line" data-act="theme">${app.dark ? 'Light mode' : 'Dark mode'}</button><button class="cta line" data-act="sound">${snd ? 'Sound off' : 'Sound on'}</button>
      <label class="vh" for="cur-m">Currency</label><select id="cur-m">${Object.keys(CUR)
        .map(x => `<option${x === app.cur ? ' selected' : ''}>${x}</option>`)
        .join(
          '',
        )}</select>${langSelect('lang-m', app.lang)}${supported() ? `<label class="check"><input type="checkbox" switch role="switch" id="haptic-sw"${enabled() ? ' checked' : ''}><span>Touch feedback</span></label>` : ''}</div></div></div>
  <div class="mfoot"><span>Fine jewellery, London</span><span>Designed by Amirreza Ashab, 2026</span></div>`;
}
export function quickHTML(p: Piece) {
  return `<div class="ql"><div class="frame art" data-lit data-art="quick" style="${hueVar(STONES[p.stone].h)}">${art(p, { metal: selections.quick.metal, size: 'panel' })}</div>
    <div><h2>${p.name}</h2><p class="muted">${short(p)}</p><p style="font-size:20px;font-weight:500;margin:16px 0">${fmt(p.price)}</p><p>${p.desc}</p>${optsHTML(p, 'quick')}<p style="margin-top:20px"><a class="u" href="#piece-${p.id}">See full details</a></p></div></div>`;
}
export const sizeHTML = () => `<h2>Find your ring size</h2>
  <div class="seg sztabs" role="tablist" aria-label="How to find your size"><button role="tab" id="sztab-m" aria-controls="szpane-m" data-act="sztab" data-v="m" aria-selected="true">Measure on screen</button><button role="tab" id="sztab-c" aria-controls="szpane-c" data-act="sztab" data-v="c" aria-selected="false" tabindex="-1">Size chart</button></div>
  <div class="szpane" data-pane="m" id="szpane-m" role="tabpanel" aria-labelledby="sztab-m">${szMeasure()}</div>
  <div class="szpane" data-pane="c" id="szpane-c" role="tabpanel" aria-labelledby="sztab-c" hidden><p class="muted" style="max-width:60ch">Measure the inside of a ring that fits the same finger, edge to edge, and match the diameter below. If you are between two sizes, take the larger.</p>
  <table class="sizetab"><thead><tr><th>UK</th><th>EU</th><th>US</th><th>Inside diameter</th></tr></thead><tbody>${RINGTAB.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]} mm</td></tr>`).join('')}</tbody></table></div>`;
export const searchHTML = () =>
  `<div class="sbox"><label class="vh" for="q">Search the collection</label><input id="q" type="search" placeholder="Search the collection" autocomplete="off" autofocus><div id="sres">${searchRes('')}</div></div>`;
export function searchRes(q: string) {
  q = q.trim().toLowerCase();
  if (!q)
    return `<p class="muted" style="margin-top:18px">Try a stone, a cut or a type of piece: emerald, pear, ring.</p>`;
  const words = q.split(/\s+/),
    l = P.filter(p => {
      const hay = [p.name, p.type, TYPES[p.type], p.stone, CUTNAME[p.cut], METALS[p.metal].name, p.setting]
        .join(' ')
        .toLowerCase();
      return words.every(w => hay.includes(w));
    });
  if (!l.length)
    return `<p style="margin-top:18px">Nothing matches “${esc(q)}”. Try a stone or a type of piece, or <a class="u" href="#bespoke">design your own</a>.</p>`;
  return `<div class="sres">${l.map(p => `<a href="#piece-${p.id}"><div class="frame art" style="${hueVar(STONES[p.stone].h)}">${art(p, { size: 'thumb' })}</div><div><strong>${p.name}</strong><small>${short(p)}</small></div><span>${fmt(p.price)}</span></a>`).join('')}</div>`;
}
