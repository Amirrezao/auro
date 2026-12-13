/* Lab audit of the key pages with Lighthouse, once as a mid-range phone and once as a laptop. */
import { mkdir, writeFile } from 'node:fs/promises';
import { launch as launchChrome } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { KEY_PAGES } from '../lib/pages.ts';
import { CHROME } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

interface Result {
  form: 'mobile' | 'desktop';
  page: string;
  scores: Record<string, number>;
  metrics: Record<string, number>;
  totalKb: number;
  requests: number;
  /** Audits that scored below 0.9, worst first. */
  failed: { id: string; title: string; score: number }[];
}

const METRICS = {
  'first-contentful-paint': 'fcpMs',
  'largest-contentful-paint': 'lcpMs',
  'total-blocking-time': 'tbtMs',
  'cumulative-layout-shift': 'cls',
  'speed-index': 'speedIndexMs',
} as const;

const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const chrome = await launchChrome({
  chromePath: CHROME,
  chromeFlags: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const out: Result[] = [];

for (const form of ['mobile', 'desktop'] as const) {
  for (const path of KEY_PAGES) {
    const run = await lighthouse(
      server.url + path,
      {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        blockedUrlPatterns: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'],
      },
      form === 'desktop' ? desktopConfig : undefined,
    );
    if (!run) continue;
    const { lhr } = run;
    const scores: Record<string, number> = {};
    for (const [id, cat] of Object.entries(lhr.categories)) scores[id] = Math.round((cat.score ?? 0) * 100);
    const metrics: Record<string, number> = {};
    for (const [audit, name] of Object.entries(METRICS)) {
      const v = lhr.audits[audit]?.numericValue ?? 0;
      metrics[name] = name === 'cls' ? Math.round(v * 1000) / 1000 : Math.round(v);
    }
    const failed = Object.values(lhr.audits)
      .filter(a => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'notApplicable')
      .map(a => ({ id: a.id, title: a.title, score: Math.round((a.score ?? 0) * 100) / 100 }))
      .sort((x, y) => x.score - y.score);
    out.push({
      form,
      page: path || '/',
      scores,
      metrics,
      totalKb: Math.round((lhr.audits['total-byte-weight']?.numericValue ?? 0) / 102.4) / 10,
      requests: (lhr.audits['network-requests']?.details as { items?: unknown[] } | undefined)?.items?.length ?? 0,
      failed,
    });
    console.log(form, path || '/', JSON.stringify(scores));
  }
}

await chrome.kill();
await server.close();
await mkdir(new URL('../baseline/', import.meta.url), { recursive: true });
await writeFile(new URL('../baseline/lighthouse.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
