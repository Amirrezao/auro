/* Checks the service worker: it installs, pages and pictures already seen still open when the server is gone,
   a page never seen shows the offline page, and a new build clears the old caches.
   The server really is stopped (not a browser setting), so the worker's own requests fail too.
   Usage: node tests/flows/offline.ts   (after npm run build) */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { launch } from '../lib/browser.ts';
import { serve, type Running } from '../lib/static-server.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'auro-offline-'));
cpSync(DIST, dir, { recursive: true });
const port = 9100 + Math.floor(Math.random() * 600);
let server: Running = await serve(dir, '/auro/', port);
const base = `http://127.0.0.1:${port}/auro/`;
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', e => errors.push(String(e)));

let passed = 0;
let total = 0;
function check(name: string, ok: boolean, extra = '') {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
}
const go = async (path: string) => {
  const r = await page.goto(base + path, { waitUntil: 'load' }).catch(() => null);
  await page.waitForTimeout(400);
  return r;
};
const cacheNames = (p: Page) => p.evaluate(() => caches.keys());

/* ── first visit: the worker installs ───────────────────── */
await go('?nointro');
const controlled = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  return { active: reg.active?.state, scope: reg.scope };
});
check('the worker installs and activates', controlled.active === 'activated', JSON.stringify(controlled));
check('its scope is the whole site', controlled.scope === base, controlled.scope);
await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 5000 }).catch(() => {});
const names = await cacheNames(page);
check('files every page needs are stored at install', names.some(n => n.startsWith('auro-static-')), names.join(','));

/* ── visit two pages so they are stored ─────────────────── */
await go('collection/?nointro');
await go('piece/solenne/?nointro');
await page.evaluate(() => Promise.all([...document.images].map(i => (i.complete ? 0 : i.decode().catch(() => 0)))));
await page.waitForTimeout(600);
const stored = await page.evaluate(async () => {
  const out: string[] = [];
  for (const n of await caches.keys()) if (n.startsWith('auro-pages-')) for (const r of await (await caches.open(n)).keys()) out.push(new URL(r.url).pathname);
  return out;
});
check('visited pages are stored as they are opened', stored.some(p => p.endsWith('/collection/')) && stored.some(p => p.endsWith('/piece/solenne/')), stored.join(','));
const pics = await page.evaluate(async () => (await (await caches.open('auro-images')).keys()).length);
check('pictures seen are stored', pics > 0, String(pics));

/* ── server gone ────────────────────────────────────────── */
await server.close();
await go('piece/solenne/?nointro');
const piece = await page.evaluate(() => ({
  title: document.title,
  h1: document.querySelector('h1')?.textContent ?? '',
  font: getComputedStyle(document.body).fontFamily.includes('Geist'),
  sheet: [...document.styleSheets].length > 0,
  pictureOk: [...document.images].filter(i => i.complete && i.naturalWidth > 0).length,
}));
check('a visited piece page opens with the server stopped', /Solenne/i.test(piece.title + piece.h1), JSON.stringify(piece));
check('with its stylesheet and fonts', piece.sheet && piece.font, JSON.stringify(piece));
check('and its pictures', piece.pictureOk > 0, JSON.stringify(piece));

await go('collection/?stone=ruby');
const filtered = await page.evaluate(() => document.querySelector('h1')?.textContent ?? '');
check('a filtered collection falls back to the stored collection page', /collection/i.test(filtered), filtered);

await go('journal/care/');
const off = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent ?? '', items: [...document.querySelectorAll('#cached a')].map(a => a.textContent) }));
check('a page never visited shows the offline page', /offline/i.test(off.h1), JSON.stringify(off));
check('which lists the pages that are stored', off.items.includes('Collection') && off.items.length >= 2, JSON.stringify(off));

/* ── server back ────────────────────────────────────────── */
server = await serve(dir, '/auro/', port);
await go('journal/care/?nointro');
const online = await page.evaluate(() => document.querySelector('h1')?.textContent ?? '');
check('with the server back, the real page is shown', !/offline/i.test(online) && online.length > 0, online);

/* ── a new build clears old caches ──────────────────────── */
const before = (await cacheNames(page)).filter(n => n.startsWith('auro-static-'));
const worker = join(dir, 'sw.js');
writeFileSync(worker, readFileSync(worker, 'utf8').replace(/__VERSION__="[0-9a-f]+"/, '__VERSION__="0000000000"'));
await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  await reg.update();
});
/* the new worker takes over once the open page has settled: the visitor's next page load */
await page.waitForTimeout(1500);
await go('?nointro');
await page.waitForFunction(async () => !(await caches.keys()).some(n => n.startsWith('auro-static-') && n !== 'auro-static-0000000000') && (await caches.keys()).includes('auro-static-0000000000'), null, { timeout: 10000 }).catch(() => {});
const after = await cacheNames(page);
if (process.env.DEBUG_SW) console.log(await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; return [reg.installing?.state, reg.waiting?.state, reg.active?.state, reg.active?.scriptURL]; }));
check('a new version stores its own files', after.includes('auro-static-0000000000'), after.join(','));
check('and removes the old ones', before.every(n => !after.includes(n)) && after.includes('auro-images'), `${before} -> ${after}`);
check('no script errors', errors.length === 0, errors.join(' | '));

await browser.close();
await server.close();
rmSync(dir, { recursive: true, force: true });
console.log(`${passed} of ${total} passed`);
process.exit(passed === total ? 0 : 1);
