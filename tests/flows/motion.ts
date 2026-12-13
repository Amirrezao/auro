/* Checks the motion tokens: every duration and easing in the stylesheets comes from the tokens (except a short list of long scenes),
   the springs are present with a fallback, and people who ask for less motion get no movement and only short fades.
   Usage: node tests/flows/motion.ts   (after npm run build) */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0;
let total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};
const files = (d: string): string[] => readdirSync(d).flatMap(f => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const root = new URL('../../src/styles/', import.meta.url).pathname;
const css = files(root).filter(f => f.endsWith('.css') && !f.endsWith('motion.css') && !f.endsWith('reduced-motion.css'));

/* ── the source ─────────────────────────────────────────── */
const rawEase: string[] = [];
const rawDur: string[] = [];
for (const f of css) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/(?<![\w-])(transition|animation)(?:-timing-function)?\s*:\s*([^;}]+)/g)) {
      const items: string[] = [];
      let depth = 0, cur = '';
      for (const ch of m[2]) {
        if (ch === '(') depth++;
        if (ch === ')') depth--;
        if (ch === ',' && depth === 0) { items.push(cur); cur = ''; } else cur += ch;
      }
      items.push(cur);
      for (const it of items) {
        if (/cubic-bezier\(/.test(it) && !/var\(--ease/.test(it)) rawEase.push(`${f.split('/src/')[1]}:${i + 1}`);
        /* the first time in an item is its duration: it has to be a token, unless it is a long scene (over 1.25 s) */
        const t = it.replace(/var\([^)]*\)/g, '').match(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/);
        const first = it.match(/(?<![\w.-])(var\(--dur-[\w-]+\)|\d*\.?\d+m?s)/);
        if (t && first && !first[1].startsWith('var(') && Number(t[1]) * (t[2] === 'ms' ? 0.001 : 1) <= 1.25 && Number(t[1]) !== 0) rawDur.push(`${f.split('/src/')[1]}:${i + 1} ${it.trim().slice(0, 40)}`);
      }
    }
  });
}
check('no cubic-bezier outside the tokens', rawEase.length === 0, rawEase.join(' '));
check('no short duration written by hand', rawDur.length === 0, rawDur.join(' | '));
/* whitespace removed, so the check does not depend on how the file is formatted */
const tokens = readFileSync(root + 'motion.css', 'utf8').replace(/\s+/g, '');
check('six durations and three easings are defined', /--dur-6/.test(tokens) && /--ease-in-out/.test(tokens) && /--ease-out/.test(tokens));
check('springs are linear() behind an @supports with a plain fallback', /@supports\(animation-timing-function:linear\(0,1\)\)/.test(tokens) && /--spring:var\(--ease-out\)/.test(tokens));
const pts = (tokens.match(/--spring:linear\(([^)]*)\)/)?.[1] ?? '').split(',').length;
check('the spring has enough points to look smooth', pts >= 24, String(pts));

/* ── in the browser ─────────────────────────────────────── */
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
for (const reduce of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(300);
  const v = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return { d3: s.getPropertyValue('--dur-3').trim(), spring: s.getPropertyValue('--spring').trim().slice(0, 7), dur: s.getPropertyValue('--dur-spring').trim() };
  });
  if (!reduce) {
    check('normal: tokens keep their lengths', v.d3 === '.35s' && v.dur === '.8s', JSON.stringify(v));
    check('normal: the spring is a linear() curve', v.spring === 'linear(', v.spring);
  } else {
    check('reduced: durations become short', v.d3 === '.12s' && v.dur === '.12s', JSON.stringify(v));
    check('reduced: the spring turns into a plain ease', !v.spring.startsWith('linear'), v.spring);
    const running = await page.evaluate(() => document.getAnimations().filter(a => (a as CSSAnimation).animationName && !/^(vt|fade)/.test((a as CSSAnimation).animationName!) && a.effect?.getTiming().iterations === Infinity).length);
    check('reduced: no looping animation is running', running === 0, String(running));
  }
  await ctx.close();
}
check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
