/* Takes the same screenshots of every page at three widths, for comparing before and after a change.
   Usage: node tests/visual/capture.ts <folder name> */
import { mkdir } from 'node:fs/promises';
import { PAGES } from '../lib/pages.ts';
import { BLOCKED_HOSTS, SEEDED_RANDOM, launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { settle } from '../lib/settle.ts';

const name = process.argv[2];
if (!name) throw new Error('give the output folder a name');
const outDir = new URL(`../baseline/shots/${name}/`, import.meta.url);
await mkdir(outDir, { recursive: true });

const WIDTHS = [
  { id: 'm', width: 390, height: 844, mobile: true },
  { id: 't', width: 820, height: 1180, mobile: false },
  { id: 'd', width: 1440, height: 900, mobile: false },
];

const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const browser = await launch();
let count = 0;

for (const w of WIDTHS) {
  const context = await browser.newContext({
    viewport: { width: w.width, height: w.height },
    deviceScaleFactor: 1,
    isMobile: w.mobile,
    hasTouch: w.mobile,
    reducedMotion: 'reduce',
  });
  await context.route(BLOCKED_HOSTS, route => route.abort());
  await context.addInitScript(SEEDED_RANDOM);
  for (const path of PAGES) {
    const page = await context.newPage();
    await page.goto(server.url + path + (path.includes('?') ? '' : '?nointro'), { waitUntil: 'load' });
    await settle(page);
    const file = `${w.id}-${(path || 'home').replace(/\/$/, '').replace(/[/.]/g, '_')}.png`;
    await page.screenshot({ path: new URL(file, outDir).pathname, fullPage: true });
    count++;
    await page.close();
  }
  await context.close();
}

await browser.close();
await server.close();
console.log(count, 'screenshots in', outDir.pathname);
