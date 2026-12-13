/* Proves that a rewrite of the stylesheet changes nothing.
   Each page is loaded once with the old build. In that same page, the old stylesheet and the new one are switched
   in turn and the computed style of every element is compared, so timing and page state cannot cause noise.
   Variants cover dark mode, the candle lighting and the header glass; hovering covers the interactive elements.
   Usage: node tests/visual/css-compare.ts <old build folder> <new build folder> */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PAGES } from '../lib/pages.ts';
import { BLOCKED_HOSTS, SEEDED_RANDOM, launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { settle } from '../lib/settle.ts';

const [oldDir, newDir] = process.argv.slice(2);
if (!oldDir || !newDir) throw new Error('usage: css-compare.ts <old build> <new build>');

const cssOf = async (dir: string) => {
  const name = (await readdir(join(dir, 'assets'))).find(f => f.endsWith('.css'));
  if (!name) throw new Error('no stylesheet in ' + dir);
  return readFile(join(dir, 'assets', name), 'utf8');
};
const oldCss = await cssOf(oldDir);
const newCss = await cssOf(newDir);

const VARIANTS: { id: string; apply: string; undo: string }[] = [
  { id: 'light', apply: '0', undo: '0' },
  { id: 'dark', apply: `document.body.classList.add('dark')`, undo: `document.body.classList.remove('dark')` },
  {
    id: 'candle',
    apply: `document.querySelectorAll('.pstage').forEach(e=>e.classList.add('candle','velvet'))`,
    undo: `document.querySelectorAll('.pstage').forEach(e=>e.classList.remove('candle','velvet'))`,
  },
  { id: 'glass-on', apply: `document.documentElement.classList.add('lg-on')`, undo: '0' },
  { id: 'glass-on-dark', apply: `document.body.classList.add('dark')`, undo: `document.body.classList.remove('dark');document.documentElement.classList.remove('lg-on')` },
  { id: 'glass-soft', apply: `document.documentElement.classList.add('lg-soft')`, undo: `document.documentElement.classList.remove('lg-soft')` },
  { id: 'intro', apply: `document.documentElement.classList.add('intro-on')`, undo: `document.documentElement.classList.remove('intro-on')` },
  { id: 'view-transition', apply: `document.documentElement.classList.add('vt')`, undo: `document.documentElement.classList.remove('vt')` },
];

/** Installed in every page: compares the two stylesheets on a set of elements and returns what differs. */
const HELPERS = `
window.__css = (() => {
  const dump = (el, pseudo) => { const cs = getComputedStyle(el, pseudo); const o = {}; for (let i = 0; i < cs.length; i++) o[cs[i]] = cs.getPropertyValue(cs[i]); return o; };
  const label = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');
  const setSheet = which => { document.getElementById('__old').media = which === 'old' ? 'all' : 'not all'; document.getElementById('__new').media = which === 'new' ? 'all' : 'not all'; };
  const snapshot = els => { const m = new Map(); for (const el of els) { m.set(el, dump(el)); for (const p of ['::before', '::after']) { const d = dump(el, p); if (d.content !== 'none' && d.content !== 'normal') m.set(el + p, d); } } return m; };
  const collect = els => { const out = []; for (const el of els) { out.push([el, '']); out.push([el, '::before']); out.push([el, '::after']); } return out; };
  return {
    install(oldCss, newCss) {
      document.querySelectorAll('link[rel=stylesheet]').forEach(l => l.remove());
      for (const [id, css] of [['__old', oldCss], ['__new', newCss]]) { const s = document.createElement('style'); s.id = id; s.textContent = css; document.head.append(s); }
    },
    compare(els) {
      const diffs = [];
      const pairs = els.flatMap(el => [[el, undefined], [el, '::before'], [el, '::after']]);
      setSheet('old'); const A = pairs.map(([el, p]) => dump(el, p));
      setSheet('new'); const B = pairs.map(([el, p]) => dump(el, p));
      setSheet('old');
      pairs.forEach(([el, p], i) => {
        if (p && (A[i].content === 'none' || A[i].content === 'normal') && (B[i].content === 'none' || B[i].content === 'normal')) return;
        const props = Object.keys(A[i]).filter(k => A[i][k] !== B[i][k]).map(k => k + ': ' + A[i][k] + ' -> ' + B[i][k]);
        if (props.length) diffs.push(label(el) + (p ?? '') + '  ' + props.slice(0, 4).join('; '));
      });
      return { checked: pairs.length, diffs };
    },
    all: () => [document.documentElement, ...document.querySelectorAll('*')],
  };
})();`;

const server = await serve(oldDir);
const browser = await launch();
let checked = 0;
const problems: string[] = [];

for (const width of [390, 820, 1440]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    isMobile: width < 600,
    hasTouch: width < 600,
    reducedMotion: 'reduce',
  });
  await context.route(BLOCKED_HOSTS, route => route.abort());
  await context.addInitScript(SEEDED_RANDOM);
  for (const path of PAGES) {
    const page = await context.newPage();
    await page.goto(server.url + path + '?nointro', { waitUntil: 'load' });
    await settle(page);
    await page.evaluate(HELPERS);
    await page.evaluate(
      ([a, b]) => (window as unknown as { __css: { install(a: string, b: string): void } }).__css.install(a, b),
      [oldCss, newCss] as const,
    );
    for (const v of VARIANTS) {
      if (v.id === 'candle' && !path.startsWith('piece/')) continue;
      await page.evaluate(v.apply);
      const r = await page.evaluate(`(() => window.__css.compare(window.__css.all()))()`) as { checked: number; diffs: string[] };
      checked += r.checked;
      r.diffs.slice(0, 25).forEach(d => problems.push(`${width} ${v.id} ${path || '/'}: ${d}`));
      await page.evaluate(v.undo);
    }
    if (width !== 820) {
      const targets = page.locator('a,button,[role=tab],label,.card,select,input');
      const count = Math.min(await targets.count(), 40);
      for (let i = 0; i < count; i++) {
        const t = targets.nth(i);
        if (!(await t.isVisible().catch(() => false))) continue;
        await t.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
        await t.hover({ timeout: 1500, force: true }).catch(() => {});
        const r = (await t.evaluate(
          el => (window as unknown as { __css: { compare(e: Element[]): { checked: number; diffs: string[] } } }).__css.compare([el, ...el.querySelectorAll('*')]),
        )) as { checked: number; diffs: string[] };
        checked += r.checked;
        r.diffs.slice(0, 10).forEach(d => problems.push(`${width} hover ${path || '/'}: ${d}`));
      }
    }
    await page.close();
  }
  await context.close();
  console.log('width', width, 'done');
}

await browser.close();
await server.close();
console.log(checked, 'element styles compared');
if (problems.length) {
  console.log(problems.length, 'differences:');
  const seen = new Set<string>();
  for (const p of problems) {
    const key = p.replace(/^\d+ \S+ \S+: /, '');
    if (!seen.has(key)) {
      seen.add(key);
      console.log(' ', p);
    }
  }
  process.exitCode = 1;
} else {
  console.log('no differences');
}
