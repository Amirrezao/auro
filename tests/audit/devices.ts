/* Loads every page on every device of the matrix and records what a visitor would feel:
   layout shift, paint timing, long tasks, weight, sideways overflow, tiny tap targets and errors. */
import { mkdir, writeFile } from 'node:fs/promises';
import { PAGES, DEVICES } from '../lib/pages.ts';
import { BLOCKED_HOSTS, SEEDED_RANDOM, contextFor, launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

interface Row {
  device: string;
  page: string;
  lcpMs: number | null;
  fcpMs: number | null;
  cls: number;
  longTasks: number;
  longTaskMs: number;
  transferKb: number;
  requests: number;
  domNodes: number;
  overflowX: boolean;
  smallTargets: number;
  errors: string[];
}

const PROBE = `
  window.__vitals = { lcp: null, cls: 0, longTasks: 0, longTaskMs: 0 };
  new PerformanceObserver(list => { for (const e of list.getEntries()) window.__vitals.lcp = e.startTime; })
    .observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__vitals.cls += e.value; })
    .observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(list => { for (const e of list.getEntries()) { window.__vitals.longTasks++; window.__vitals.longTaskMs += e.duration; } })
    .observe({ type: 'longtask', buffered: true });
`;

/** Folder to measure; DIST=/some/folder measures a saved build instead. */
const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const browser = await launch();
const rows: Row[] = [];
const only = process.argv[2];

for (const spec of DEVICES.filter(d => !only || d.name === only)) {
  const context = await browser.newContext(contextFor(spec));
  await context.route(BLOCKED_HOSTS, route => route.abort());
  await context.addInitScript(SEEDED_RANDOM);
  await context.addInitScript(PROBE);
  for (const path of PAGES) {
    const page = await context.newPage();
    const errors: string[] = [];
    let bytes = 0;
    let requests = 0;
    page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
    page.on('console', m => {
      if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) errors.push(m.text().slice(0, 160));
    });
    page.on('response', async res => {
      requests++;
      const len = Number(res.headers()['content-length'] ?? 0);
      const size = len || (await res.body().catch(() => Buffer.alloc(0))).length;
      bytes += size;
    });
    await page.goto(server.url + path, { waitUntil: 'load' });
    await page.waitForTimeout(3500); // let the opening moment finish
    const m = await page.evaluate(() => {
      const v = (window as unknown as { __vitals: { lcp: number | null; cls: number; longTasks: number; longTaskMs: number } }).__vitals;
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
      const small = [...document.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[role="button"]')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24);
      }).length;
      return {
        ...v,
        fcp,
        nodes: document.getElementsByTagName('*').length,
        overflowX: document.documentElement.scrollWidth > innerWidth + 1,
        small,
      };
    });
    rows.push({
      device: spec.name,
      page: path || '/',
      lcpMs: m.lcp === null ? null : Math.round(m.lcp),
      fcpMs: m.fcp === null ? null : Math.round(m.fcp),
      cls: Math.round(m.cls * 1000) / 1000,
      longTasks: m.longTasks,
      longTaskMs: Math.round(m.longTaskMs),
      transferKb: Math.round(bytes / 102.4) / 10,
      requests,
      domNodes: m.nodes,
      overflowX: m.overflowX,
      smallTargets: m.small,
      errors,
    });
    await page.close();
  }
  await context.close();
  console.log('done', spec.name);
}

await browser.close();
await server.close();
await mkdir(new URL('../baseline/', import.meta.url), { recursive: true });
await writeFile(new URL('../baseline/devices.json', import.meta.url), JSON.stringify(rows, null, 2) + '\n');
console.log(rows.length, 'measurements saved');
