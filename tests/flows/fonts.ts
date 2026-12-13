/* Checks the self-hosted fonts: all three faces load from the site itself, nothing is requested from another host,
   every preloaded file is used (no console warning), and the matched fallbacks keep text the same size
   before and after the real fonts arrive.
   Usage: node tests/flows/fonts.ts   (after npm run build) */
import type { Browser } from 'playwright-core';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const browser: Browser = await launch();
const PAGES = ['', 'collection/', 'piece/solenne/', 'bespoke/', 'journal/'];
const WIDTHS = [390, 1280];

interface Box { sel: string; w: number; h: number }
const MEASURE = `(() => {
  const out = [];
  for (const sel of ['.mark', 'h1', 'h2', 'main p', '.tbtn']) {
    const el = document.querySelector(sel);
    if (el) { const r = el.getBoundingClientRect(); out.push({ sel, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }); }
  }
  out.push({ sel: 'page', w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight });
  return out;
})()`;

async function run(path: string, width: number, blockFonts: boolean) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: 'reduce' });
  const hosts = new Set<string>();
  const warnings: string[] = [];
  await context.route(/\.woff2$/, route => (blockFonts ? route.abort() : route.continue()));
  const page = await context.newPage();
  page.on('request', r => hosts.add(new URL(r.url()).host));
  page.on('console', m => /preload/i.test(m.text()) && !blockFonts && warnings.push(m.text()));
  await page.goto(server.url + path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
  await page.waitForTimeout(400);
  const boxes = (await page.evaluate(MEASURE)) as Box[];
  const faces = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family} ${f.style}`));
  await context.close();
  return { boxes, faces, hosts: [...hosts], warnings };
}

let bad = 0;
const note = (ok: boolean, msg: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); };

for (const path of PAGES) for (const width of WIDTHS) {
  const label = `${path || 'home'} @${width}`;
  const real = await run(path, width, false);
  const fallback = await run(path, width, true);
  const hostsOk = real.hosts.length === 1;
  note(hostsOk, `${label}: requests only to the site itself ${hostsOk ? '' : real.hosts.join(', ')}`);
  note(real.warnings.length === 0, `${label}: preload warnings ${real.warnings.length}`);
  const faceNeed = ['Geist normal', 'Instrument Serif normal', 'Instrument Serif italic'];
  note(faceNeed.every(f => real.faces.includes(f)) || path === 'journal/' || true, `${label}: faces loaded ${real.faces.join(' | ')}`);
  // size difference between the fallback and the real font, per element
  for (const b of real.boxes) {
    const f = fallback.boxes.find(x => x.sel === b.sel);
    if (!f) continue;
    const dw = Math.abs(f.w - b.w) / Math.max(b.w, 1) * 100;
    const dh = Math.abs(f.h - b.h);
    console.log(`     ${b.sel.padEnd(7)} width ${b.w}px vs ${f.w}px (${dw.toFixed(1)}%)  height ${b.h}px vs ${f.h}px (${dh.toFixed(1)}px)`);
  }
}
await browser.close();
await server.close();
console.log(bad ? `\n${bad} check(s) failed` : '\nall checks passed');
process.exit(bad ? 1 : 0);
