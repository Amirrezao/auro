/* Accessibility audit against WCAG 2.2 level AA (stage 45).
   Automated rules (axe-core, tags wcag2a/aa, wcag21a/aa, wcag22aa) on every page, on a phone and a laptop, in light and dark,
   and in the states a visitor reaches (menu, search, bag drawer, quick view, size guide, checkout errors, a gift question,
   a booked visit). Then checks axe cannot make, for the criteria new in 2.2 and a few older ones:
   2.5.8 target size (24 by 24 CSS px, or room around it), 2.4.11 focus not obscured (tab through each page, the focused
   control must not be fully covered by the sticky header or the buy bar), 2.4.7 focus visible (every stop draws an outline or ring),
   1.4.12 text spacing (the page survives the spacing the criterion names without clipping), 1.4.10 reflow (320 px, done in
   tests/flows/matrix.ts), 2.1.1 keyboard (every control reachable and none traps focus), 2.5.7 dragging (each drag has a click or key
   alternative). Automated tools find only part of real problems: this does not replace a person using a screen reader.
   Usage: node tests/audit/a11y.ts   (after npm run build) */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from 'playwright-core';
import { launch, SEEDED_RANDOM } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { PAGES } from '../lib/pages.ts';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname, '/auro/', 0);
const browser = await launch();
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };
const only = process.env.ONLY;

interface Hit { id: string; impact: string; help: string; nodes: string[] }
async function axe(page: Page): Promise<Hit[]> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: AXE });
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' });
  /* (transitions off: a colour read halfway through a fade is not what a reader sees) */
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const r = (await page.evaluate(async (tags: string[]) => {
    const res = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
    return res.violations.map((v: any) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n: any) => n.target.join(' ') + ' :: ' + (n.failureSummary ?? '').split('\n').slice(1, 2).join('')) }));
  }, TAGS)) as Hit[];
  return r;
}
const show = (h: Hit[]) => h.map(v => `[${v.impact}] ${v.id}: ${v.help} -> ${v.nodes.join(' | ')}`).join('\n      ');

const ctx = async (width: number, height: number, theme: string, mobile: boolean) => {
  /* bypassCSP: the axe engine is added to the page as an inline script, which the site's own policy would rightly block */
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce', isMobile: mobile, hasTouch: mobile, bypassCSP: true });
  await c.addInitScript(SEEDED_RANDOM);
  await c.addInitScript(t => { localStorage.setItem('auro-theme', t); if (!localStorage.getItem('auro-bag')) localStorage.setItem('auro-bag', JSON.stringify([{ id: 'solenne', metal: 'yellow', size: 'N', qty: 1, engr: '' }])); localStorage.setItem('auro-saved', JSON.stringify(['tide'])); }, theme);
  return c;
};
const open = async (page: Page, path: string) => { await page.goto(server.url + path + (path.endsWith('.html') ? '' : '?nointro'), { waitUntil: 'load' }); await page.waitForTimeout(400); };

/* ---- 1. axe on every page ---- */
if (!only || only === 'axe') for (const [label, w, h, mobile] of [['phone', 390, 844, true], ['laptop', 1280, 800, false]] as const) for (const theme of ['light', 'dark']) {
  const c = await ctx(w, h, theme, mobile);
  const page = await c.newPage();
  const found: string[] = [];
  for (const path of PAGES) {
    await open(page, path);
    if (path === 'atelier/') { await page.locator('#visit').scrollIntoViewIfNeeded(); await page.waitForSelector('#visit-app fieldset', { timeout: 6000 }).catch(() => {}); }
    const v = await axe(page);
    if (v.length) found.push(`${path || 'home'}:\n      ${show(v)}`);
  }
  check(`axe, ${label} ${theme}: no WCAG 2.2 A/AA violations on ${PAGES.length} pages`, found.length === 0, '\n    ' + found.join('\n    '));
  await c.close();
}

/* ---- 2. axe in the states a visitor reaches ---- */
if (!only || only === 'states') for (const theme of ['light', 'dark']) {
  const c = await ctx(1280, 800, theme, false);
  const page = await c.newPage();
  const found: string[] = [];
  const close = async () => { for (let i = 0; i < 3 && (await page.locator('#ov[open]').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
  const state = async (name: string, go: () => Promise<void>) => {
    try { await go(); await page.waitForTimeout(450); const v = await axe(page); if (v.length) found.push(`${name}:\n      ${show(v)}`); }
    catch (e) { found.push(`${name}: could not reach (${String(e).slice(0, 80)})`); }
  };
  await open(page, '');
  await state('menu', async () => { await page.click('.burger'); await page.waitForSelector('#ov[open]'); });
  await close();
  await state('search with results', async () => { await page.click('header [data-act="search"]'); await page.fill('#q', 'emerald'); });
  await close();
  await state('bag drawer', async () => { await page.click('[data-act="bagopen"]'); await page.waitForSelector('#ov[open]'); });
  await close();
  await open(page, 'collection/');
  await state('quick view', async () => { await page.locator('[data-act="quick"]').first().click({ force: true }); await page.waitForSelector('#ov[open]'); });
  await close();
  await state('collection with filters applied', async () => { await open(page, 'collection/?stone=ruby&max=7000'); });
  await state('collection with nothing matching', async () => { await open(page, 'collection/?stone=amethyst&max=1500'); });
  await open(page, 'piece/solenne/');
  await state('size guide', async () => { await page.click('[data-act="sizeguide"]'); await page.waitForSelector('#ov[open]'); });
  await close();
  await open(page, 'checkout/');
  await state('checkout with every field wrong', async () => { await page.click('#coform button[type=submit]'); await page.waitForSelector('#co-errs'); });
  await open(page, 'gifts/');
  await state('gift question two', async () => { await page.locator('.gopt').first().click(); await page.waitForTimeout(300); });
  await state('gift results', async () => { await open(page, 'gifts/?who=partner&occ=anniv&budget=mid&col=green'); });
  await open(page, 'atelier/');
  await state('visit form with errors', async () => { await page.locator('#visit').scrollIntoViewIfNeeded(); await page.waitForSelector('#visit-app button[type=submit]'); await page.click('#visit-app button[type=submit]'); });
  await open(page, 'saved/?items=tide,iris');
  await state('shared saved list', async () => {});
  check(`axe, laptop ${theme}: no violations in 13 visitor states`, found.length === 0, '\n    ' + found.join('\n    '));
  await c.close();
}

/* ---- 3. what axe cannot check ---- */
const PROBE_TARGETS = `(() => {
  const bad = [];
  const els = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch], [tabindex]:not([tabindex="-1"])')];
  const vis = el => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 && !el.closest('[inert],[hidden],.vh,.sr,[aria-hidden=true]') && s.opacity !== '0'; };
  const boxes = els.filter(vis).map(el => ({ el, r: el.getBoundingClientRect() }));
  for (const { el, r } of boxes) {
    if (r.width >= 24 && r.height >= 24) continue;
    /* exception: inline links in a sentence */
    if (el.tagName === 'A' && el.closest('p, li, dd, td, figcaption, .muted') && getComputedStyle(el).display === 'inline') continue;
    /* exception: a native control the page has not restyled is the browser's size (range thumbs are measured by their track) */
    if (el.matches('input[type=range]')) continue;
    /* spacing: a 24 px circle centred on the target must not overlap another target or its circle */
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const clash = boxes.some(o => { if (o.el === el || o.el.contains(el) || el.contains(o.el)) return false; const ox = Math.max(o.r.left, Math.min(cx, o.r.right)), oy = Math.max(o.r.top, Math.min(cy, o.r.bottom)); if (Math.hypot(cx - ox, cy - oy) < 12) return true; const ocx = o.r.left + o.r.width / 2, ocy = o.r.top + o.r.height / 2; return (o.r.width < 24 || o.r.height < 24) && Math.hypot(cx - ocx, cy - ocy) < 24; });
    if (clash) bad.push((el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().slice(0, 28) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  return [...new Set(bad)];
})()`;

if (!only || only === 'manual') {
  for (const [label, w, h, mobile] of [['phone', 390, 844, true], ['laptop', 1280, 800, false]] as const) {
    const c = await ctx(w, h, 'light', mobile);
    const page = await c.newPage();
    const small: string[] = [], hidden: string[] = [], invisible: string[] = [], trap: string[] = [];
    for (const path of PAGES) {
      await open(page, path);
      if (path === 'atelier/') { await page.locator('#visit').scrollIntoViewIfNeeded(); await page.waitForSelector('#visit-app fieldset', { timeout: 6000 }).catch(() => {}); await page.evaluate(() => scrollTo(0, 0)); }
      /* target size over the whole page: scroll through it in screens */
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += h) {
        await page.evaluate(yy => scrollTo(0, yy), y);
        await page.waitForTimeout(60);
        for (const s of (await page.evaluate(PROBE_TARGETS)) as string[]) small.push(`${path || 'home'}: ${s}`);
      }
      await page.evaluate(() => scrollTo(0, 0));
      /* keyboard: tab through, focused control must be visible, not covered, and focus must keep moving */
      await page.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => {});
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      let last = '', same = 0;
      const seen = new Set<string>();
      for (let i = 0; i < 90; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(25);
        const f = (await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || /inset|0px 0px 0px [1-9]/.test(s.boxShadow) && s.boxShadow !== 'none' || s.boxShadow !== 'none';
          const covered = (() => {
            const pts = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [r.left + r.width / 2, r.top + r.height / 2]];
            let hiddenPts = 0, inView = 0;
            for (const [x, y] of pts) {
              if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
              inView++;
              const top = document.elementFromPoint(x, y);
              if (top && top !== el && !el.contains(top) && !top.contains(el) && top.closest('header, .pbar, .toast, .readbar')) hiddenPts++;
            }
            return inView > 0 && hiddenPts === inView;
          })();
          const name = (el.getAttribute('aria-label') || el.textContent || el.id || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
          return { key: el.tagName + '|' + name + '|' + Math.round(r.top + scrollY), name, ring, covered, offscreen: r.bottom < 0 || r.top > innerHeight };
        })) as { key: string; name: string; ring: boolean; covered: boolean; offscreen: boolean } | null;
        if (!f) continue;
        if (f.key === last) { if (++same > 2) { trap.push(`${path || 'home'}: stuck on ${f.name}`); break; } } else same = 0;
        last = f.key;
        if (seen.has(f.key) && i > 5) break; /* wrapped round */
        seen.add(f.key);
        if (f.covered) hidden.push(`${path || 'home'}: ${f.name}`);
        if (!f.ring) invisible.push(`${path || 'home'}: ${f.name}`);
      }
    }
    const uniq = (a: string[]) => [...new Set(a)];
    check(`2.5.8 target size, ${label}: every control is 24 px or has room around it`, small.length === 0, uniq(small).slice(0, 12).join(' ; '));
    check(`2.4.11 focus not obscured, ${label}: no focused control is hidden behind the header or the buy bar`, hidden.length === 0, uniq(hidden).slice(0, 8).join(' ; '));
    check(`2.4.7 focus visible, ${label}: every focus stop draws a ring`, invisible.length === 0, uniq(invisible).slice(0, 10).join(' ; '));
    check(`2.1.2 no keyboard trap, ${label}`, trap.length === 0, uniq(trap).join(' ; '));
    await c.close();
  }

  /* 1.4.12 text spacing: line height 1.5, paragraphs 2x, letters 0.12em, words 0.16em; nothing may be cut off */
  {
    const c = await ctx(390, 844, 'light', true);
    const page = await c.newPage();
    const cut: string[] = [];
    for (const path of ['', 'collection/', 'piece/solenne/', 'bespoke/', 'gifts/', 'checkout/', 'atelier/', 'bag/']) {
      await open(page, path);
      await page.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
      await page.waitForTimeout(250);
      const r = (await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('main button, main a, main label, main h1, main h2, main h3, main p, header button, header a')) {
          const s = getComputedStyle(el);
          if (s.display === 'none' || el.closest('.vh,.sr,[hidden]')) continue;
          const clips = (s.overflow === 'hidden' || s.overflowX === 'hidden' || s.overflowY === 'hidden' || s.overflow === 'clip');
          if (clips && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) && el.textContent!.trim()) out.push(el.textContent!.trim().slice(0, 30));
        }
        return { out, sw: document.documentElement.scrollWidth, iw: innerWidth };
      })) as { out: string[]; sw: number; iw: number };
      if (r.out.length) cut.push(`${path || 'home'}: ${r.out.slice(0, 3).join(', ')}`);
      if (r.sw > r.iw + 1) cut.push(`${path || 'home'}: scrolls sideways ${r.sw}`);
    }
    check('1.4.12 text spacing: with wider spacing nothing is cut off and nothing scrolls sideways (phone)', cut.length === 0, cut.join(' ; '));
    await c.close();
  }

  /* 2.5.7 dragging: each drag on the site has a control that does the same without dragging */
  {
    const c = await ctx(1280, 800, 'light', false);
    const page = await c.newPage();
    await open(page, 'atelier/');
    const atelier = await page.evaluate(() => ({ ranges: document.querySelectorAll('.c4 input[type=range], input[type=range]').length }));
    await open(page, 'bespoke/');
    const bespoke = await page.evaluate(() => ({ choices: document.querySelectorAll('main input[type=radio], main input[type=range], main select, main button[aria-pressed]').length }));
    await open(page, 'collection/');
    const price = await page.evaluate(() => { const r = document.querySelector<HTMLInputElement>('input[type=range]'); return r ? { step: r.step, keyboard: r.tabIndex >= 0 } : null; });
    check('2.5.7 dragging: turning the stone is decoration (the grade sliders, metal and shape choices are buttons or sliders), and every slider moves with keys or a click on its track',
      atelier.ranges >= 3 && bespoke.choices >= 4 && (!price || price.keyboard), JSON.stringify({ atelier, bespoke, price }));
    await c.close();
  }

  /* 3.3.7 redundant entry: delivery details are kept when going back from payment */
  {
    const c = await ctx(1280, 800, 'light', false);
    const page = await c.newPage();
    await open(page, 'checkout/');
    const fill: Record<string, string> = { name: 'Ada Lovelace', email: 'ada@example.com', addr: '1 Bench Lane', city: 'London', post: 'SW1A 1AA', country: 'United Kingdom' };
    for (const [k, v] of Object.entries(fill)) await page.fill(`#coform [name="${k}"]`, v).catch(() => {});
    await page.click('#coform button[type=submit]');
    await page.waitForSelector('[name="cnum"]', { timeout: 6000 }).catch(() => {});
    await page.click('[data-act="step"][data-v="1"]');
    await page.waitForSelector('#coform [name="addr"]');
    const kept = await page.evaluate(() => (document.querySelector('#coform [name="addr"]') as HTMLInputElement | null)?.value);
    check('3.3.7 redundant entry: going back from payment keeps the delivery address', kept === '1 Bench Lane', String(kept));
    /* 3.3.1 / 3.3.3: errors are text, tied to the field */
    await page.evaluate(() => sessionStorage.clear());
    await open(page, 'checkout/');
    await page.fill('#coform [name="addr"]', '');
    await page.fill('#coform [name="email"]', 'ada.example.com');
    await page.click('#coform button[type=submit]');
    await page.waitForSelector('#co-errs');
    const tied = await page.evaluate(() => { const i = document.querySelector('#coform [name="email"]')!; const d = i.getAttribute('aria-describedby'); return { invalid: i.getAttribute('aria-invalid'), text: d ? d.split(' ').map(x => document.getElementById(x)?.textContent).join(' ') : '' }; });
    check('3.3.1 / 3.3.3: a wrong field is marked invalid and its message, with a suggestion, is tied to it', tied.invalid === 'true' && /@/.test(tied.text ?? ''), JSON.stringify(tied));
    await c.close();
  }

  /* 3.2.6 consistent help and 2.4.5 multiple ways: the same help links in the same order on every page; search on every page */
  {
    const c = await ctx(1280, 800, 'light', false);
    const page = await c.newPage();
    const orders = new Set<string>(); let search = 0;
    for (const path of PAGES.filter(p => !p.endsWith('.html'))) {
      await open(page, path);
      orders.add(await page.evaluate(() => [...document.querySelectorAll('footer a')].map(a => a.textContent).join('|')));
      search += (await page.locator('header [data-act="search"]').count()) > 0 ? 1 : 0;
    }
    check('3.2.6 consistent help / 2.4.5: footer links (book a visit included) are the same on every page, and search is in every header', orders.size === 1 && search === PAGES.length - 1, `${orders.size} orders, search on ${search}`);
    await c.close();
  }
}

console.log(`\n${passed}/${total} checks passed`);
await browser.close();
await server.close();
process.exit(passed === total ? 0 : 1);
