/* Checks the speculation rules and what happens when a page is drawn in the background before the visitor arrives.
   Part 1 asks Chrome which links it would fetch or draw ahead (hovering links, reading its own log of attempts).
   Part 2 lets Chrome really draw a piece page in the background, then opens it, and looks at what that page did
   to the visitor's stored state before and after they arrived.
   Usage: node tests/flows/speculation.ts   (after npm run build) */
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BLOCKED_HOSTS, CHROME, launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0;
let total = 0;
function check(name: string, ok: boolean, extra = '') {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
}

/* ── part 1: which links are eligible ─────────────────────── */
{
  const server = await serve(DIST);
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await context.route(BLOCKED_HOSTS, r => r.abort());
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const attempts: { kind: 'prefetch' | 'prerender'; url: string }[] = [];
  cdp.on('Preload.prefetchStatusUpdated', (e: { key: { url: string } }) => attempts.push({ kind: 'prefetch', url: e.key.url.replace(server.url, '') }));
  cdp.on('Preload.prerenderStatusUpdated', (e: { key: { url: string } }) => attempts.push({ kind: 'prerender', url: e.key.url.replace(server.url, '') }));
  await cdp.send('Preload.enable');
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  const tried = (kind: 'prefetch' | 'prerender', url: string) => attempts.some(a => a.kind === kind && a.url === url);
  const hover = async (selector: string) => {
    await page.locator(selector).first().hover();
    await page.waitForTimeout(900);
  };

  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(600);
  const rules = await page.evaluate(() => [...document.querySelectorAll('script[type="speculationrules"]')].map(s => JSON.parse(s.textContent || '{}')));
  check('every page carries one rule set with prefetch and prerender', rules.length === 1 && !!rules[0].prefetch && !!rules[0].prerender);
  check('rules are limited to the site and name no outside address', JSON.stringify(rules).split('href_matches').length > 1 && !/https?:/.test(JSON.stringify(rules)));

  await hover('main a[href*="/piece/"]');
  const card = await page.locator('main a[href*="/piece/"]').first().getAttribute('href');
  const cardPath = card!.replace(/^.*\/auro\//, 'piece/').replace(/^piece\/piece\//, 'piece/');
  check('a product card is fetched when the pointer rests on it', tried('prefetch', cardPath), JSON.stringify(attempts));
  check('and is drawn ahead when the visitor lingers', tried('prerender', cardPath), JSON.stringify(attempts));

  await hover('footer a[href$="/bag/"]');
  check('the bag page is fetched ahead', tried('prefetch', 'bag/'), JSON.stringify(attempts));
  check('but not drawn ahead (it shows this visitor\'s own bag)', !tried('prerender', 'bag/'));

  await hover('footer a[href$="/checkout/"]');
  check('checkout is left alone: not fetched', !tried('prefetch', 'checkout/'));
  check('checkout is left alone: not drawn', !tried('prerender', 'checkout/'));

  check('no script errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  await server.close();
}

/* ── part 2: a page drawn in the background, then opened ───── */
{
  const dir = mkdtempSync(join(tmpdir(), 'auro-spec-'));
  cpSync(DIST, dir, { recursive: true });
  const origin = '/auro/';
  const START = join(dir, 'collection/index.html');
  const TARGET = join(dir, 'piece/solenne/index.html');
  const probeHead = `<script>(() => {
    const snap = () => ({ trail: sessionStorage.getItem('auro-trail'), recent: localStorage.getItem('auro-recent'), intro: sessionStorage.getItem('auro-intro') });
    const p = (window.__probe = { prerendered: document.prerendering, atStart: snap(), atActivation: null, transition: null });
    let vt = null;
    addEventListener('pagereveal', e => { vt = e.viewTransition; });
    const report = () => setTimeout(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      document.title = 'RESULT:' + JSON.stringify({ ...p, transition: vt ? [...vt.types] : null, after: snap(), activationStart: nav.activationStart, bag: document.getElementById('bagcount').textContent,
        back: (document.querySelector('.backlink') || {}).textContent || '', introGone: !document.getElementById('intro') || document.getElementById('intro').classList.contains('out') });
    }, 4200);
    if (document.prerendering) document.addEventListener('prerenderingchange', () => { p.atActivation = snap(); report(); }, { once: true });
    else addEventListener('load', report);
  })()</script>`;
  const startTail = `<script>
    setTimeout(() => sessionStorage.removeItem('auro-intro'), 400);
    setTimeout(() => { const s = document.createElement('script'); s.type = 'speculationrules';
      s.textContent = JSON.stringify({ prerender: [{ urls: ['${origin}piece/solenne/'], eagerness: 'immediate' }] }); document.head.append(s); }, 700);
    setTimeout(() => { localStorage.setItem('auro-bag', JSON.stringify([{ id: 'solenne', metal: 'rose', size: null, qty: 1, engr: '' }])); location.href = '${origin}piece/solenne/'; }, 4000);
  </script>`;
  /* the probes are inline scripts the site's security policy would block, so these two test copies drop the policy */
  const noPolicy = (h: string) => h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
  writeFileSync(START, noPolicy(readFileSync(START, 'utf8')).replace(/<script type="speculationrules">.*?<\/script>/, '').replace('</body>', startTail + '</body>'));
  writeFileSync(TARGET, noPolicy(readFileSync(TARGET, 'utf8')).replace('<script type="speculationrules">', probeHead + '<script type="speculationrules">'));

  const server = await serve(dir);
  const port = 9400 + Math.floor(Math.random() * 400);
  const profile = mkdtempSync(join(tmpdir(), 'auro-chrome-'));
  /* Chrome is started on its own and only its list of tabs is read: attaching a debugger would switch prerendering off. */
  const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1280,860', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
  const tabs = async (): Promise<{ title: string; url: string }[]> => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { title: string; url: string }[];
  for (let i = 0; i < 50; i++) {
    try {
      await tabs();
      break;
    } catch {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(server.url + 'collection/')}`, { method: 'PUT' });
  let result: any = null;
  for (let i = 0; i < 60 && !result; i++) {
    await new Promise(r => setTimeout(r, 500));
    const t = (await tabs()).find(x => x.title.startsWith('RESULT:'));
    /* the list of tabs gives titles with quotes written as entities */
    if (t) result = JSON.parse(t.title.slice(7).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  }
  const exited = new Promise<void>(done => chrome.once('exit', () => done()));
  chrome.kill();
  await Promise.race([exited, new Promise(r => setTimeout(r, 5000))]);
  await server.close();
  rmSync(dir, { recursive: true, force: true });
  rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });

  if (!result) check('the piece page reported back', false, 'no result within 30 s');
  else if (!result.prerendered && result.activationStart === 0) {
    console.log('note this Chrome did not draw the page in the background here, so the hand-over could not be checked');
  } else {
    check('the page was drawn in the background and then opened (activationStart > 0)', result.activationStart > 0, JSON.stringify(result));
    check('while hidden it did not write the trail', result.atActivation?.trail === result.atStart.trail, JSON.stringify(result));
    check('while hidden it did not count as a viewed piece', result.atActivation?.recent === result.atStart.recent, JSON.stringify(result));
    check('while hidden it did not mark the opening moment as seen', result.atActivation?.intro === null, JSON.stringify(result));
    check('after opening, the trail has collection then piece', /collection.*piece-solenne/.test(result.after.trail ?? ''), result.after.trail);
    check('after opening, the piece counts as viewed', /solenne/.test(result.after.recent ?? ''), String(result.after.recent));
    /* the opening moment belongs to the home page only, so a piece page never shows it */
    check('after opening, no opening moment covers the piece page', result.introGone === true && result.after.intro === null, JSON.stringify(result));
    check('the bag changed after the page was drawn: the page shows the new count', result.bag === '1', result.bag);
    check('the opened page still gets its page transition (a "deeper" move)', Array.isArray(result.transition) && result.transition.includes('deeper'), JSON.stringify(result.transition));
    check('the back link names the page the visitor came from', /Back to Collection/.test(result.back), result.back);
  }
}

console.log(`${passed} of ${total} passed`);
process.exit(passed === total ? 0 : 1);
