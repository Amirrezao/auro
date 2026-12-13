/* Measures what one page costs a first-time visitor on a phone: bytes by kind (text counted as gzip, the way GitHub
   Pages sends it), request count, and a few lab metrics read inside the page itself. Used by the budget check. */
import { gzipSync } from 'node:zlib';
import type { Browser } from 'playwright-core';
import { BLOCKED_HOSTS } from '../lib/browser.ts';
import { settle } from '../lib/settle.ts';

export type Kind = 'document' | 'script' | 'stylesheet' | 'font' | 'image' | 'other';

export interface Cost {
  page: string;
  bytes: Record<Kind, number> & { total: number };
  requests: number;
  /** Bytes of what blocks the first paint: the document, the stylesheet, scripts and preloaded fonts. */
  critical: number;
  /** Everything fetched before the visitor scrolls: what the first screen costs. */
  firstScreen: number;
  /** Addresses that answered with an error or never arrived (the page itself excepted). */
  failed: string[];
  lcpMs: number;
  cls: number;
  /** Time the main thread spent in tasks over 50 ms, counted after the first paint. */
  blockingMs: number;
}

const kindOf = (type: string, url: string): Kind => {
  if (/text\/html/.test(type)) return 'document';
  if (/javascript/.test(type)) return 'script';
  if (/text\/css/.test(type)) return 'stylesheet';
  if (/font\//.test(type)) return 'font';
  if (/^image\//.test(type)) return 'image';
  return /\.(woff2?|ttf)$/.test(url) ? 'font' : 'other';
};
const TEXT = /^(text\/|application\/(javascript|json|xml))|svg/;

const WATCH = `
  window.__m = { lcp: 0, cls: 0, fcp: 0, tasks: [] };
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__m.tasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
`;

/** One cold visit on a 390 px phone with a 3x screen. Each call starts from an empty cache and empty storage. */
export async function measure(browser: Browser, url: string, label: string): Promise<Cost> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await context.route(BLOCKED_HOSTS, r => r.abort());
  await context.addInitScript(WATCH);
  const bytes: Cost['bytes'] = { document: 0, script: 0, stylesheet: 0, font: 0, image: 0, other: 0, total: 0 };
  let requests = 0;
  let critical = 0;
  const failed: string[] = [];
  const pending: Promise<void>[] = [];
  const seen = new Set<string>();
  context.on('response', r => {
    if (!r.url().startsWith('http://127.0.0.1')) return;
    /* pages the browser fetches ahead for a possible next click are not part of this visit */
    if (/prefetch|prerender/.test(r.request().headers()['sec-purpose'] ?? '')) return;
    /* the worker storing files for offline use runs when the browser is idle; it is not what this visit needed */
    if (r.request().serviceWorker()) return;
    if (r.status() >= 400 && r.url() !== url) failed.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`);
    if (seen.has(r.url())) return;
    seen.add(r.url());
    pending.push(
      r.body().then(body => {
        const type = r.headers()['content-type'] ?? '';
        const kind = kindOf(type, r.url());
        const size = TEXT.test(type) ? gzipSync(body, { level: 9 }).length : body.length;
        bytes[kind] += size;
        bytes.total += size;
        requests += 1;
        if (kind === 'document' || kind === 'script' || kind === 'stylesheet' || kind === 'font') critical += size;
      }, () => undefined),
    );
  });
  context.on('requestfailed', r => r.url().startsWith('http://127.0.0.1') && failed.push(`failed ${r.url().replace(/^https?:\/\/[^/]+/, '')}`));
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await Promise.all(pending);
  const firstScreen = bytes.total;
  /* the largest paint is read before the page is scrolled through: a browser stops looking for it at the visitor's
     first scroll, but a scroll made by a script does not stop it, and a picture far down the page would then count */
  const lcpBeforeScroll = await page.evaluate(() => (window as unknown as { __m: { lcp: number } }).__m.lcp);
  await settle(page);
  await Promise.all(pending);
  const m = await page.evaluate(() => {
    const w = window as unknown as { __m: { lcp: number; cls: number; fcp: number; tasks: [number, number][] } };
    return { lcp: w.__m.lcp, cls: w.__m.cls, blocking: w.__m.tasks.filter(t => t[0] >= w.__m.fcp).reduce((n, t) => n + Math.max(0, t[1] - 50), 0) };
  });
  await context.close();
  return { page: label, bytes, requests, critical, firstScreen, failed, lcpMs: Math.round(lcpBeforeScroll), cls: Math.round(m.cls * 1000) / 1000, blockingMs: Math.round(m.blocking) };
}
