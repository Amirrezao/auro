/* Looks at every picture on every page: which file the browser chose, how large it is drawn, and whether the file is
   the right size for that (sharp on a 3x phone, not several times larger than needed). Also flags pictures with no
   width and height, broken pictures, and any file that is not AVIF where AVIF is offered.
   Usage: node tests/audit/images.ts   (after npm run build)
          WIDE=1 node tests/audit/images.ts   lists every picture, not only the ones to look at */
import { BLOCKED_HOSTS, launch } from '../lib/browser.ts';
import { PAGES } from '../lib/pages.ts';
import { settle } from '../lib/settle.ts';
import { serve } from '../lib/static-server.ts';

const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const browser = await launch();
const SCREENS = [
  { name: 'phone 390 @3x', width: 390, height: 844, dpr: 3, mobile: true },
  { name: 'laptop 1280 @2x', width: 1280, height: 800, dpr: 2, mobile: false },
  { name: 'desktop 1920 @1x', width: 1920, height: 1080, dpr: 1, mobile: false },
];

interface Row { page: string; screen: string; file: string; type: string; natural: number; need: number; drawn: number; hasSize: boolean; broken: boolean; bytes: number }
const rows: Row[] = [];

for (const screen of SCREENS) {
  const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: screen.dpr, isMobile: screen.mobile, hasTouch: screen.mobile, reducedMotion: 'reduce' });
  await context.route(BLOCKED_HOSTS, r => r.abort());
  const sizes = new Map<string, number>();
  context.on('response', async r => {
    if (/\/img\//.test(r.url())) sizes.set(r.url(), (await r.body().catch(() => Buffer.alloc(0))).length);
  });
  const page = await context.newPage();
  for (const path of PAGES) {
    await page.goto(server.url + path, { waitUntil: 'load' });
    await settle(page);
    const found = await page.evaluate(() =>
      [...document.images].map(img => {
        const r = img.getBoundingClientRect();
        return { src: img.currentSrc, natural: img.naturalWidth, drawn: r.width, hasSize: img.hasAttribute('width') && img.hasAttribute('height'), complete: img.complete, lazy: img.loading === 'lazy' };
      }),
    );
    for (const f of found) {
      if (!f.src.includes('/img/')) continue;
      const file = f.src.split('/img/')[1]!;
      rows.push({
        page: path || 'home', screen: screen.name, file, type: file.split('.').pop()!, natural: Number(/-(\d+)\.\w+$/.exec(file)?.[1] ?? f.natural),
        need: Math.round(f.drawn * screen.dpr), drawn: Math.round(f.drawn), hasSize: f.hasSize,
        broken: !f.complete || (f.natural === 0 && f.drawn > 0), bytes: sizes.get(f.src) ?? 0,
      });
    }
  }
  await context.close();
}

const flag = (r: Row) => {
  const out: string[] = [];
  if (r.broken) out.push('broken');
  if (!r.hasSize) out.push('no width/height');
  if (r.type !== 'avif') out.push(`served as ${r.type}`);
  if (r.drawn > 0 && r.natural < r.need * 0.9) out.push(`soft: file ${r.natural}px for ${r.need}px`);
  if (r.drawn > 0 && r.natural > r.need * 1.7) out.push(`too large: file ${r.natural}px for ${r.need}px`);
  return out;
};

let problems = 0;
const bySlot = new Map<string, Row[]>();
for (const r of rows) {
  const issues = flag(r);
  if (issues.length || process.env.WIDE) {
    console.log(`${issues.length ? 'LOOK' : '    '} ${r.screen.padEnd(16)} ${r.page.padEnd(22)} ${r.file.padEnd(26)} drawn ${String(r.drawn).padStart(4)}px need ${String(r.need).padStart(4)}px  ${issues.join('; ')}`);
  }
  if (issues.some(i => i === 'broken' || i === 'no width/height' || i.startsWith('served'))) problems++;
  bySlot.set(r.screen, [...(bySlot.get(r.screen) ?? []), r]);
}
console.log('\nBytes of pictures per screen, all pages, each file counted once per page:');
for (const [screen, list] of bySlot) {
  const total = list.reduce((n, r) => n + r.bytes, 0);
  const soft = list.filter(r => r.drawn > 0 && r.natural < r.need * 0.9).length;
  const big = list.filter(r => r.drawn > 0 && r.natural > r.need * 1.7).length;
  console.log(`  ${screen.padEnd(16)} ${list.length} pictures, ${(total / 1024).toFixed(0)} KB, ${soft} soft, ${big} larger than needed`);
}
await browser.close();
await server.close();
console.log(problems ? `\n${problems} picture(s) with a real problem` : '\nno broken pictures, all have a size, all served as AVIF');
process.exit(problems ? 1 : 0);
