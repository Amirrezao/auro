/* Checks the built site against the budgets in budgets.ts.
   Usage: node tests/budget/check.ts            files, then every page on a phone
          node tests/budget/check.ts --files    files only (no browser; quick enough for every deploy)
          node tests/budget/check.ts --pages    pages only
   Exits 1 when anything is over budget. */
import { appendFileSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { launch } from '../lib/browser.ts';
import { PAGES } from '../lib/pages.ts';
import { serve } from '../lib/static-server.ts';
import { EVERY_PAGE, FILES, PAGE, groupOf } from './budgets.ts';
import { measure, type Cost } from './measure.ts';

const dist = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
const args = new Set(process.argv.slice(2));
const wantFiles = !args.has('--pages');
const wantPages = !args.has('--files');

interface Line { where: string; what: string; value: number; limit: number; unit: string }
const lines: Line[] = [];
const check = (where: string, what: string, value: number, limit: number, unit: string) => lines.push({ where, what, value, limit, unit });
const kb = (n: number) => Math.round((n / 1024) * 10) / 10;

/* ── files ─────────────────────────────────────────────── */
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

if (wantFiles) {
  const all = walk(dist);
  let stored = 0;
  let css = 0;
  for (const file of all) {
    const rel = relative(dist, file);
    const raw = readFileSync(file);
    stored += raw.length;
    const ext = extname(file);
    if (ext === '.js') {
      const size = kb(gzipSync(raw, { level: 9 }).length);
      check(rel, 'script file', size, FILES.lazyScript.test(rel) ? FILES.lazyScriptKb : FILES.scriptKb, 'KB');
    } else if (ext === '.css') {
      /* The stylesheet of a chosen language is fetched only by visitors who choose one, so it has its own limit. */
      const size = gzipSync(raw, { level: 9 }).length;
      if (/(^|\/)translate-[^/]*\.css$/.test(rel)) check(rel, 'language stylesheet', kb(size), 2, 'KB');
      else css += size;
    } else if (ext === '.woff2') {
      check(rel, 'font file', kb(raw.length), FILES.fontKb, 'KB');
    } else if (ext === '.html') {
      check(rel, 'document', kb(gzipSync(raw, { level: 9 }).length), FILES.documentKb, 'KB');
    } else if (['.avif', '.webp', '.jpg', '.png'].includes(ext) && rel !== 'og-image.jpg') {
      check(rel, 'picture file', kb(raw.length), FILES.imageKb, 'KB');
    }
  }
  check('assets/*.css', 'stylesheets together', kb(css), FILES.stylesheetKb, 'KB');
  check('dist', 'built folder', Math.round((stored / 1048576) * 10) / 10, FILES.distMb, 'MB');
  check('dist', 'number of files', all.length, FILES.files, 'files');
  void statSync;
}

/* ── pages ─────────────────────────────────────────────── */
const costs: Cost[] = [];
if (wantPages) {
  const server = await serve(dist);
  const browser = await launch();
  for (const path of PAGES) {
    /* with no order placed, the confirmation sends the visitor to the home page: nothing of its own to measure */
    if (path === 'confirmed/') continue;
    const label = path || 'home';
    /* Bytes do not change between runs; the lab metrics do a little on a busy machine, so a page is measured again
       (up to twice) before a metric counts as over. */
    let cost = await measure(browser, server.url + path, label);
    for (let again = 0; again < 2 && (cost.lcpMs > EVERY_PAGE.lcpMs || cost.cls > EVERY_PAGE.cls || cost.blockingMs > EVERY_PAGE.blockingMs); again++) {
      const next = await measure(browser, server.url + path, label);
      cost = { ...cost, lcpMs: Math.min(cost.lcpMs, next.lcpMs), cls: Math.min(cost.cls, next.cls), blockingMs: Math.min(cost.blockingMs, next.blockingMs) };
    }
    costs.push(cost);
    const group = PAGE[groupOf(label)];
    check(label, `failed requests${cost.failed.length ? ' (' + cost.failed.slice(0, 3).join(', ') + ')' : ''}`, cost.failed.length, 0, '');
    check(label, 'whole visit', kb(cost.bytes.total), group.totalKb, 'KB');
    check(label, 'first screen', kb(cost.firstScreen), group.firstScreenKb, 'KB');
    check(label, 'pictures', kb(cost.bytes.image), group.imageKb, 'KB');
    check(label, 'requests', cost.requests, group.requests, 'req');
    check(label, 'before first paint', kb(cost.critical), EVERY_PAGE.criticalKb, 'KB');
    check(label, 'scripts', kb(cost.bytes.script), EVERY_PAGE.scriptKb, 'KB');
    check(label, 'stylesheets', kb(cost.bytes.stylesheet), EVERY_PAGE.stylesheetKb, 'KB');
    check(label, 'fonts', kb(cost.bytes.font), EVERY_PAGE.fontKb, 'KB');
    check(label, 'document', kb(cost.bytes.document), EVERY_PAGE.documentKb, 'KB');
    check(label, 'largest paint', cost.lcpMs, EVERY_PAGE.lcpMs, 'ms');
    check(label, 'layout shift', cost.cls, EVERY_PAGE.cls, '');
    check(label, 'blocking time', cost.blockingMs, EVERY_PAGE.blockingMs, 'ms');
  }
  await browser.close();
  await server.close();
}

/* ── report ────────────────────────────────────────────── */
const over = lines.filter(l => l.value > l.limit);
if (wantPages) {
  console.log('page'.padEnd(26) + 'visit  first  pics  req  crit   lcp   cls  block');
  for (const c of costs) {
    console.log(
      c.page.padEnd(26) +
        [kb(c.bytes.total), kb(c.firstScreen), kb(c.bytes.image), c.requests, kb(c.critical), c.lcpMs, c.cls, c.blockingMs].map(v => String(v).padStart(5)).join(' '),
    );
  }
  console.log('');
}
const fileLines = lines.filter(l => !costs.some(c => c.page === l.where) && l.where !== 'dist' && l.where !== 'assets/*.css');
if (wantFiles) {
  const biggest = (what: string) => fileLines.filter(l => l.what === what).sort((a, b) => b.value - a.value)[0];
  for (const what of ['script file', 'font file', 'document', 'picture file']) {
    const b = biggest(what);
    if (b) console.log(`${what.padEnd(14)} largest ${String(b.value).padStart(6)} ${b.unit} of ${b.limit}  ${b.where}`);
  }
  for (const l of lines.filter(l => l.where === 'dist' || l.where === 'assets/*.css')) console.log(`${l.what.padEnd(22)} ${l.value} ${l.unit} of ${l.limit}`);
  console.log('');
}
if (over.length) {
  console.log(`OVER BUDGET (${over.length}):`);
  for (const l of over) console.log(`  ${l.where}: ${l.what} ${l.value}${l.unit ? ' ' + l.unit : ''} > ${l.limit}`);
} else {
  console.log(`All ${lines.length} budget checks pass.`);
}

const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const rows = over.length ? over.map(l => `| ${l.where} | ${l.what} | ${l.value} ${l.unit} | ${l.limit} |`).join('\n') : '| all | every check | within budget | |';
  appendFileSync(summary, `### Performance budget\n\n| Where | What | Now | Limit |\n|---|---|---|---|\n${rows}\n`);
}
process.exit(over.length ? 1 : 0);
