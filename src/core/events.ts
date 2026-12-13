import { art, relight } from '../art/gem';
import { curKey, go, keyToPath } from './links';
import { onShown } from './prerender';
import { afterBag, badge, rerender, route, start, toBag, toast } from './render';
import {
  DEFAULT_FILTERS,
  selections,
  SHIP,
  addItem,
  applyTheme,
  bespokeDesign,
  bsQuery,
  c4,
  filtersQuery,
  keep,
  reload,
  save,
  saved,
  snapshot,
  totals,
} from './state';
import { app } from './store';
import { METALS, RM, SIZES, bProd, byId, defSize, fmt, resolve, short } from '../data/catalogue';
import { sharedIds } from '../views/bag';
import { monthSlug } from '../data/birthstones';
import { GOCC, GIFT_QUESTIONS, GWHO, giftQuery } from '../data/gift-finder';
import type { CurrencyCode, MetalKey, PieceType, ShipKey } from '../types';
import { goRoom } from '../fx/rooms';
import { INVOKERS, closeOv, openOv, ovKind, overlayPanel } from '../ui/overlay';
import { menuHTML, quickHTML, searchHTML, searchRes, sizeHTML } from '../ui/overlay-views';
import { bCenter, bSide } from '../views/birthstones';
import { engrSVG, initSel, metalNote } from '../views/shared';
import { bsBreakHTML, bsSize } from '../views/bespoke';
import { C4, c4SVG, showFilters, updGrid } from '../views/shop';

/* light, loupe and tilt follow the pointer */
export function markLoaded(root?: ParentNode | null) {
  (root || document).querySelectorAll<HTMLImageElement>('img.photo').forEach(i => {
    if (i.complete && i.naturalWidth) i.classList.add('ld');
  });
}

/** The last piece taken out of the bag, so Undo can put it back where it was. */
let lastRemoved: { it: import('../types').BagItem; n: number; added: boolean } | null = null;
export function setup() {
  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    if ((e.target as Element).closest<HTMLElement>('#ovp a[href]')) closeOv(true);
    const b = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!b) return;
    /* every control that needs a value carries data-v */
    const a = b.dataset.act,
      v = b.dataset.v as string;
    const box = b.closest<HTMLElement>('[data-opts]'),
      key = box?.dataset.opts as 'pdp' | 'quick' | undefined,
      s = key ? selections[key] : undefined;
    if (a === 'close') closeOv();
    if (a === 'theme') {
      app.dark = !app.dark;
      try {
        localStorage.setItem('auro-theme', app.dark ? 'dark' : 'light');
      } catch (e) {}
      applyTheme();
      if (ovKind === 'menu') openOv('menu', menuHTML(), 'Menu');
    }
    if (a === 'gift') {
      const g = GIFT_QUESTIONS[app.gf.step];
      app.gf[g.k] = v;
      app.gf.step++;
      rerender();
      giftChanged();
      const gb = document.getElementById('gbody');
      if (gb) {
        gb.classList.remove('gin');
        void gb.offsetWidth;
        gb.classList.add('gin');
      }
    }
    if (a === 'giftback') {
      app.gf.step = Math.max(0, app.gf.step - 1);
      delete app.gf.more;
      rerender();
      giftChanged();
    }
    if (a === 'giftreset') {
      app.gf = { step: 0 };
      rerender();
      giftChanged();
    }
    if (a === 'giftmore' || a === 'giftless') {
      if (a === 'giftmore') app.gf.more = 1;
      else delete app.gf.more;
      rerender();
      giftChanged();
    }
    if (a === 'giftadd') {
      const p = byId(v)!;
      addItem({ id: p.id, metal: p.metal, size: defSize(p), qty: 1, engr: '' });
      toBag(b.closest('.gres')?.querySelector<HTMLElement | SVGElement>('img, svg') ?? null);
    }
    if (a === 'jshare') {
      const t = document.querySelector('.post h1')?.textContent ?? 'Journal';
      void shareUrl(
        {
          title: t + ' | Auro',
          text: document.querySelector('.post .dek')?.textContent ?? t,
          url: location.origin + location.pathname,
        },
        'Link to this article copied',
      );
    }
    if (a === 'giftshare')
      void shareUrl(
        {
          title: 'Gift picks | Auro',
          text: `Three pieces for ${GWHO[app.gf.who!]}, for ${GOCC[app.gf.occ!]}`,
          url: location.origin + location.pathname + giftQuery(),
        },
        'Link to these picks copied',
      );
    if (a === 'bmonth') {
      history.replaceState(history.state, '', location.pathname + '?month=' + monthSlug(+v) + location.hash);
    }
    if (a === 'bmonth') {
      app.bMonth = +v;
      document
        .querySelectorAll<HTMLElement>('.bm')
        .forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === v)));
      const c = document.getElementById('bcenter')!,
        sd = document.getElementById('bside')!;
      c.innerHTML = bCenter();
      sd.innerHTML = bSide();
      markLoaded(c);
      markLoaded(sd);
      c.classList.remove('gin');
      void c.offsetWidth;
      c.classList.add('gin');
    }
    if (!INVOKERS) {
      if (a === 'menu') openOv('menu', menuHTML(), 'Menu');
      if (a === 'search') openOv('search', searchHTML(), 'Search');
    }
    if (a === 'sizeguide') openOv('modal', sizeHTML(), 'Ring size guide');
    if (a === 'quick') {
      const p = byId(v)!;
      initSel('quick', p);
      openOv('modal', quickHTML(p), p.name);
    }
    if (a === 'save') {
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
      const i = saved.indexOf(v);
      i < 0 ? saved.push(v) : saved.splice(i, 1);
      save();
      badge();
      document
        .querySelectorAll(`[data-act="save"][data-v="${v}"]`)
        .forEach(x => x.setAttribute('aria-pressed', String(i < 0)));
      toast(
        i < 0
          ? `<span>Saved ${byId(v)!.name}</span><a href="#saved">View saved</a>`
          : `<span>Removed ${byId(v)!.name} from saved</span>`,
      );
      if (curKey() === 'saved' && !ovKind) rerender();
    }
    if (a === 'stone') {
      go(keyToPath('collection') + filtersQuery({ ...DEFAULT_FILTERS, stone: v }));
    }
    if (a === 'flt') {
      const g = b.dataset.g as 'type' | 'stone';
      app.flt[g] = v;
      document
        .querySelectorAll<HTMLElement>(`[data-act="flt"][data-g="${g}"]`)
        .forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === v)));
      updGrid();
      showFilters();
    }
    if (a === 'unflt') {
      const g = b.dataset.g as 'type' | 'stone' | 'max';
      if (g === 'max') app.flt.max = DEFAULT_FILTERS.max;
      else {
        app.flt[g] = 'all';
        document
          .querySelectorAll<HTMLElement>(`[data-act="flt"][data-g="${g}"]`)
          .forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === 'all')));
      }
      updGrid();
      showFilters();
      document.getElementById('cnt')?.focus?.();
    }
    if (a === 'maxto') {
      app.flt.max = +v;
      updGrid();
      showFilters();
    }
    if (a === 'clear') {
      app.flt = { ...DEFAULT_FILTERS };
      showFilters();
      rerender();
    }
    if (a === 'metal' && s && box) {
      const m = v as MetalKey;
      s.metal = m;
      box
        .querySelectorAll<HTMLElement>('.swatch')
        .forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === v)));
      box.querySelector('.metal-name')!.textContent = METALS[m].name + ', 18 carat';
      {
        const p = byId(s.id)!,
          nt = box.querySelector<HTMLElement>('.shown')!;
        nt.hidden = m === p.metal;
        nt.textContent = metalNote(p, m);
      }
      const lp = document.querySelector('.loupe div');
      if (lp && key === 'pdp') lp.innerHTML = '';
      const ep = document.getElementById('engr-prev');
      if (ep && key === 'pdp') ep.innerHTML = engrSVG(s.engr, m);
    }
    if (a === 'bg') {
      selections.pdp.velvet = v === '1';
      document.getElementById('pstage')!.classList.toggle('velvet', selections.pdp.velvet);
      b.parentNode!.querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', String(c === b)));
    }
    if (a === 'size' && s && box) {
      s.size = v;
      box
        .querySelectorAll<HTMLElement>('.size')
        .forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === v)));
    }
    if (a === 'pq' && s && box) {
      s.qty = Math.max(1, Math.min(9, s.qty + +v));
      box.querySelector('.pqv')!.textContent = String(s.qty);
    }
    if (a === 'add' && s) {
      addItem({
        id: s.id,
        metal: s.metal,
        size: s.size,
        qty: s.qty,
        engr: key === 'pdp' ? s.engr.trim() : '',
      });
      toBag(
        document.querySelector<HTMLElement | SVGElement>(`[data-art="${key}"] img, [data-art="${key}"] svg`),
      );
    }
    if (a === 'suite') {
      ['solenne', 'verdant', 'jardin']
        .map(id => byId(id)!)
        .forEach(p => addItem({ id: p.id, metal: p.metal, size: defSize(p), qty: 1, engr: '' }));
      toBag(document.querySelector<HTMLElement>('.suite .trio>*'));
    }
    if (a === 'bs') {
      const g = b.dataset.g as 'type' | 'cut' | 'stone' | 'metal' | 'size';
      (bespokeDesign as unknown as Record<string, string>)[g] = v;
      if (g === 'type') {
        const Z = SIZES[v as PieceType];
        bespokeDesign.size = Z ? Z.v[Z.d] : null;
      }
      if (bespokeDesign.cut === 'emerald' || bespokeDesign.type === 'earrings') bespokeDesign.halo = false;
      rerender();
      bsChanged();
    }
    if (a === 'bsshare') void shareDesign();
    if (a === 'bsadd') {
      addItem({
        id: 'bespoke',
        cfg: {
          type: bespokeDesign.type,
          cut: bespokeDesign.cut,
          stone: bespokeDesign.stone,
          halo: bespokeDesign.halo,
          ct: bespokeDesign.ct,
          metal: bespokeDesign.metal,
        },
        metal: bespokeDesign.metal,
        size: bespokeDesign.size,
        qty: 1,
        engr: '',
      });
      toBag(document.querySelector<SVGElement>('#bs-art svg'));
    }
    if (a === 'bq') {
      const i = app.bag[+b.dataset.n!];
      i.qty = Math.max(1, Math.min(9, i.qty + +v));
      afterBag();
    }
    if (a === 'rm' || a === 'later') {
      const n = +b.dataset.n!,
        [it] = app.bag.splice(n, 1),
        p = resolve(it);
      const added = a === 'later' && !saved.includes(it.id);
      lastRemoved = { it, n, added };
      if (added) saved.push(it.id);
      afterBag();
      toast(
        a === 'later'
          ? `<span>Moved ${p.name} to saved</span><button class="lb" data-act="undo">Undo</button>`
          : `<span>Removed ${p.name}</span><button class="lb" data-act="undo">Undo</button>`,
      );
    }
    if (a === 'undo' && lastRemoved) {
      app.bag.splice(lastRemoved.n, 0, lastRemoved.it);
      if (lastRemoved.added) saved.splice(saved.indexOf(lastRemoved.it.id), 1);
      lastRemoved = null;
      afterBag();
      document.getElementById('toast')?.hidePopover?.();
    }
    if (a === 'sharesaved')
      void shareUrl(
        {
          title: 'My saved pieces | Auro',
          text: `${saved.length} pieces from Auro`,
          url: location.origin + keyToPath('saved') + '?items=' + saved.join(','),
        },
        'Link to your saved pieces copied',
      );
    if (a === 'saveall') {
      for (const id of sharedIds(location.search)) if (!saved.includes(id)) saved.push(id);
      save();
      badge();
      history.replaceState(history.state, '', keyToPath('saved'));
      rerender();
      toast('<span>Added to your saved pieces</span>');
    }
    if (a === 'print') print();
    if (a === 'reload') location.reload();
    if (a === 'promo') {
      const el = document.getElementById('promo') as HTMLInputElement,
        er = document.getElementById('promo-err')!;
      if (el.value.trim().toUpperCase() === 'AURO10') {
        app.bx.promo = true;
        rerender();
      } else {
        er.hidden = false;
        er.textContent = el.value.trim()
          ? 'That code is not valid. The demo code is AURO10.'
          : 'Enter a promo code.';
        el.focus();
      }
    }
    if (a === 'unpromo') {
      app.bx.promo = false;
      rerender();
    }
    if (a === 'step') {
      app.co.step = +v;
      route();
    }
    if (a === 'sample') {
      const d: Record<string, string> = {
        cname: app.co.d.name || 'A. Sample',
        cnum: '4242 4242 4242 4242',
        cexp: '12/29',
        ccvc: '123',
      };
      for (const k in d) (document.getElementById('f-' + k) as HTMLInputElement).value = d[k];
    }
    if (a === 'place') {
      const t = totals();
      app.lastOrder = {
        no: 'AZ-' + Math.floor(100000 + Math.random() * 900000),
        name: app.co.d.name,
        email: app.co.d.email,
        items: app.bag.map(i => ({ ...i })),
        total: t.total,
        ship: SHIP[app.co.d.ship].name,
      };
      app.bag = [];
      app.bx = { promo: false, gift: false, note: '' };
      app.co = { step: 1, d: { ship: 'courier' } };
      save();
      badge();
      go(keyToPath('confirmed'));
    }
  });
  document.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'q') document.getElementById('sres')!.innerHTML = searchRes(t.value);
    if (t.id === 'max') {
      app.flt.max = +t.value;
      t.style.setProperty('--p', ((+t.value - 1500) / 75).toFixed(1) + '%');
      updGrid();
      showFilters();
    }
    if (t.id === 'engr') {
      selections.pdp.engr = t.value;
      document.getElementById('engr-prev')!.innerHTML = engrSVG(t.value, selections.pdp.metal);
    }
    if (t.id === 'giftnote') app.bx.note = t.value;
    if (t.id === 'bs-ct') {
      bespokeDesign.ct = +t.value;
      const p = bProd(bespokeDesign);
      document.getElementById('bs-art')!.innerHTML = art(p);
      document.getElementById('bs-price')!.textContent = fmt(p.price);
      document.getElementById('bs-ctv')!.textContent = bsSize();
      document.getElementById('bs-break')!.innerHTML = bsBreakHTML();
      document.getElementById('bs-short')!.textContent =
        short(p) + ', ' + METALS[bespokeDesign.metal].name.toLowerCase();
    }
    if (t.dataset.c4) {
      const k = t.dataset.c4 as keyof typeof c4;
      c4[k] = +t.value;
      document.getElementById('c4-art')!.innerHTML = c4SVG();
      document.getElementById('c4o-' + k)!.textContent = k === 'ct' ? c4.ct.toFixed(2) + ' ct' : C4[k][c4[k]];
      if (k !== 'ct')
        document.getElementById('c4t-' + k)!.textContent =
          k === 'col' ? C4.colT(c4.col) : (k === 'cut' ? C4.cutT : C4.claT)[c4[k]];
    }
  });
  document.addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'sort') {
      app.flt.sort = t.value;
      updGrid();
      showFilters();
    }
    if (t.id === 'cur' || t.id === 'cur-m') {
      app.cur = t.value as CurrencyCode;
      (document.getElementById('cur') as HTMLSelectElement).value = app.cur;
      keep();
      rerender();
    }
    if (t.id === 'gift') {
      app.bx.gift = t.checked;
      rerender();
    }
    if (t.id === 'bs-halo') {
      bespokeDesign.halo = t.checked;
      rerender();
      bsChanged();
    }
    /* the weight is announced once the slider is let go, not at every step */
    if (t.id === 'bs-ct') bsChanged();
    if (t.name === 'ship') {
      app.co.d.ship = t.value as ShipKey;
      for (const el of document.querySelectorAll<HTMLInputElement>('#coform input:not([type=radio])'))
        app.co.d[el.name] = el.value;
      rerender();
    }
  });
  document.addEventListener('submit', e => {
    if ((e.target as HTMLElement).id !== 'coform') return;
    e.preventDefault();
    /* the checking is its own part of the site, fetched with the form */
    void import('../features/checkout-form').then(m => m.submit());
  });
  document.addEventListener('keydown', e => {
    if (!ovKind) return;
    if (e.key === 'Enter' && (e.target as HTMLElement).id === 'q') {
      const a = overlayPanel.querySelector<HTMLAnchorElement>('.sres a');
      if (a) go(a.href);
    }
  });
  document.addEventListener('pointermove', e => {
    const host = (e.target as Element).closest?.<HTMLElement>('[data-lit]');
    if (!host) return;
    const svg = host.querySelector('img.photo') || host.querySelector('svg');
    if (!svg) return;
    const hs = host.querySelector<HTMLElement>('.hstone');
    if (hs) {
      const q = hs.getBoundingClientRect();
      hs.style.setProperty('--gx', (((e.clientX - q.left) / q.width) * 100).toFixed(1) + '%');
      hs.style.setProperty('--gy', (((e.clientY - q.top) / q.height) * 100).toFixed(1) + '%');
    }
    const sp = (e.target as Element).closest<HTMLElement>('.art') || host.querySelector<HTMLElement>('.art');
    if (sp) {
      const q = sp.getBoundingClientRect();
      sp.style.setProperty('--mx', (e.clientX - q.left).toFixed(0) + 'px');
      sp.style.setProperty('--my', (e.clientY - q.top).toFixed(0) + 'px');
    }
    const r = svg.getBoundingClientRect(),
      dx = e.clientX - (r.left + r.width / 2),
      dy = e.clientY - (r.top + r.height / 2),
      L = Math.atan2(dy, dx);
    if (host.id === 'hero' && !RM) {
      const st = document.getElementById('stage')!;
      const hi = host.querySelector<HTMLElement>('.hstone');
      if (hi) hi.style.translate = `${(dx / 40).toFixed(1)}px ${(dy / 40).toFixed(1)}px`;
      st.style.transform = `perspective(900px) rotateY(${(Math.max(-1, Math.min(1, dx / 500)) * 9).toFixed(2)}deg) rotateX(${(-Math.max(-1, Math.min(1, dy / 400)) * 9).toFixed(2)}deg)`;
    }
    if (host.id === 'pstage' && e.pointerType === 'mouse') {
      const lp = host.querySelector<HTMLElement>('.loupe')!,
        artEl = host.querySelector<HTMLElement>('.art')!,
        im = artEl.querySelector<HTMLImageElement>('img.photo');
      const ar = artEl.getBoundingClientRect(),
        k = artEl.offsetWidth / ar.width || 1;
      const inside =
        im && e.clientX >= ar.left && e.clientX <= ar.right && e.clientY >= ar.top && e.clientY <= ar.bottom;
      lp.hidden = !inside;
      if (im && inside) {
        const hr = host.getBoundingClientRect(),
          ir = im.getBoundingClientRect(),
          Z = 1.8,
          D = lp.clientWidth;
        const ix = (e.clientX - ir.left) * k,
          iy = (e.clientY - ir.top) * k,
          iw = ir.width * k,
          ih = ir.height * k;
        const base = host.classList.contains('velvet')
          ? 'linear-gradient(color-mix(in srgb,var(--c) 80%,var(--bone)),color-mix(in srgb,var(--c) 80%,var(--bone)))'
          : 'linear-gradient(oklch(var(--frame-L) var(--frame-C) var(--hue)),oklch(var(--frame-L) var(--frame-C) var(--hue)))';
        lp.style.backgroundImage = `url("${im.currentSrc || im.src}"),${base}`;
        lp.style.backgroundSize = `${(iw * Z).toFixed(1)}px ${(ih * Z).toFixed(1)}px,100% 100%`;
        lp.style.backgroundPosition = `${(D / 2 - ix * Z).toFixed(1)}px ${(D / 2 - iy * Z).toFixed(1)}px,0 0`;
        lp.style.transform = `translate(${((e.clientX - hr.left) * k - lp.offsetWidth / 2).toFixed(1)}px,${((e.clientY - hr.top) * k - lp.offsetHeight / 2).toFixed(1)}px)`;
      }
    }
    host.querySelectorAll('svg').forEach(s => relight(s, L));
  });
  document.addEventListener('pointerout', e => {
    const h = (e.target as Element).closest?.<HTMLElement>('#pstage');
    if (h && !h.contains(e.relatedTarget as Node | null))
      h.querySelector<HTMLElement>('.loupe')!.hidden = true;
    const hero = (e.target as Element).closest?.<HTMLElement>('#hero');
    if (hero && !hero.contains(e.relatedTarget as Node | null)) {
      const st = document.getElementById('stage');
      if (st) st.style.transform = '';
    }
  });

  /* in-page links to a colour room on the home page */
  window.addEventListener('hashchange', () => goRoom());
  /* back to a page kept in memory by the browser, or a change made in another tab:
     bring counters, theme and any visitor-specific content up to date */
  let shown = snapshot();
  const refresh = () => {
    const now = snapshot();
    if (now === shown) return;
    shown = now;
    reload();
    applyTheme();
    badge();
    const cur = document.getElementById('cur') as HTMLSelectElement | null;
    if (cur) cur.value = app.cur;
    rerender();
  };
  addEventListener('pageshow', e => {
    if (e.persisted) refresh();
  });
  addEventListener('pagehide', () => {
    closeOv(true);
    shown = snapshot();
  });
  addEventListener('storage', refresh);
  /* a page drawn in the background before the visitor arrived may show a bag or theme that has changed since */
  onShown(refresh);
  document.addEventListener(
    'load',
    e => {
      const t = e.target as HTMLElement;
      if (t && t.tagName === 'IMG' && t.classList.contains('photo')) t.classList.add('ld');
    },
    true,
  );
  applyTheme();
  badge();
  const cur = document.getElementById('cur') as HTMLSelectElement | null;
  if (cur) cur.value = app.cur;
  start();
  goRoom();
}

/* ---------- bespoke: the design in the address, a short spoken summary, sharing ---------- */
function bsChanged() {
  history.replaceState(history.state, '', location.pathname + bsQuery() + location.hash);
  const live = document.getElementById('bs-live');
  const p = bProd(bespokeDesign);
  if (live)
    live.textContent = `${p.name}, ${short(p)}, ${METALS[bespokeDesign.metal].name.toLowerCase()}${bespokeDesign.halo ? ', with a halo' : ''}: ${fmt(p.price)}`;
}
async function shareUrl(data: { title: string; text: string; url: string }, done: string) {
  /* the system share sheet where there is one (phones, Safari); otherwise the link goes on the clipboard */
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      return;
    } catch (e) {
      /* closed without sharing: nothing to do */
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(data.url);
    toast(done);
  } catch {
    toast(
      `Copy this link: <span class="tlink">${data.url.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`,
    );
  }
}
function shareDesign() {
  const p = bProd(bespokeDesign);
  return shareUrl(
    {
      title: p.name + ' | Auro',
      text: `${short(p)}, ${METALS[bespokeDesign.metal].name.toLowerCase()}, ${fmt(p.price)}`,
      url: location.origin + location.pathname + bsQuery(),
    },
    'Link to your design copied',
  );
}
/* ---------- gift finder: the answers in the address, and the heading read out at each step ---------- */
function giftChanged() {
  history.replaceState(history.state, '', location.pathname + giftQuery() + location.hash);
  document.querySelector<HTMLElement>('#gbody .gq')?.focus({ preventScroll: true });
}
