/* Checks the text effects: split headings keep their words for readers (a hidden copy) and hide the pieces,
   letters are whole graphemes, joined scripts are only split into words, the statement lights up word by word from CSS,
   and with reduced motion the words are plain and fully visible.
   Usage: node tests/flows/text.ts   (after npm run build) */
import { stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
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
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];

{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(800);
  const h = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('#room-emerald h2')!;
    const sr = el.querySelector('.sr')!;
    const split = el.querySelector('.split')!;
    return {
      sr: sr.textContent, hidden: split.getAttribute('aria-hidden'), letters: el.querySelectorAll('.ch').length,
      n: el.style.getPropertyValue('--n'), label: el.getAttribute('aria-label'), words: el.querySelectorAll('.wd').length,
    };
  });
  check('heading: the hidden copy holds the real words', h.sr === 'Emerald', JSON.stringify(h));
  check('heading: the pieces are hidden from readers', h.hidden === 'true' && h.label === null, JSON.stringify(h));
  check('heading: one box per letter, one per word', h.letters === 7 && h.words === 1 && h.n === '7', JSON.stringify(h));

  await ctx.close();
}

/* the statement, scrolled through the screen */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => {
    const p = document.querySelector<HTMLElement>('.state p:not(.by)')!;
    const w = [...p.querySelectorAll<HTMLElement>('.wd')];
    return {
      words: w.length, n: p.style.getPropertyValue('--n'), text: p.querySelector('.sr')!.textContent,
      em: !!p.querySelector('.sr em'), anim: getComputedStyle(w[0]).animationName, tl: getComputedStyle(w[0]).animationTimeline,
      plain: p.textContent!.replace(/\s+/g, ' ').trim(),
    };
  });
  check('statement: split into words, hidden copy keeps the emphasis', st.words > 8 && st.em && st.text!.startsWith('We work with six stones'), JSON.stringify(st));
  check('statement: the words run on a CSS scroll timeline', st.anim === 'say' && st.tl.includes('view'), `${st.anim} ${st.tl}`);

  /* scroll the statement through the screen: the first words are paler than the last while it enters, all full once it is high.
     Since stage 45 a word not yet lit is the readable grey rather than faded, so "lit" is measured as how far its colour has moved
     from that grey to the text colour (0 = grey, 1 = text colour); words in the grey italic part are left out. */
  const at = async (frac: number) =>
    page.evaluate(async f => {
      const p = document.querySelector<HTMLElement>('.state p:not(.by)')!;
      const r = p.getBoundingClientRect();
      scrollBy({ top: r.top - innerHeight * f, behavior: 'instant' });
      await new Promise(x => setTimeout(x, 250));
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const lum = (css: string) => { c.clearRect(0, 0, 1, 1); c.fillStyle = css; c.fillRect(0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
      const grey = lum(getComputedStyle(document.body).getPropertyValue('--grey').trim());
      const ink = lum(getComputedStyle(p).color);
      return [...p.querySelectorAll<HTMLElement>('.wd')].filter(w => !w.closest('em')).map(w => Math.max(0, Math.min(1, (grey - lum(getComputedStyle(w).color)) / (grey - ink))));
    }, frac);
  const low = await at(0.92);
  const mid = await at(0.5);
  const hi = await at(0.12);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  check('statement: words are pale when it enters', avg(low) < 0.35, avg(low).toFixed(2));
  check('statement: words are brighter in the middle, and the first before the last', avg(mid) > avg(low) && mid[0] >= mid[mid.length - 1], `${avg(low).toFixed(2)} ${avg(mid).toFixed(2)}`);
  check('statement: every word is fully lit by the time it is high on the screen', avg(hi) > 0.97, avg(hi).toFixed(2));
  await ctx.close();
}

/* the splitter on text it must not damage: the real source, types removed, run on a blank page */
{
  const src = stripTypeScriptTypes(readFileSync(new URL('../../src/fx/split.ts', import.meta.url), 'utf8')).replace(/export /g, '');
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.setContent('<body></body>');
  const r = await page.evaluate(code => {
    new Function(code + ';window.splitText=splitText;')();
    const make = (html: string, lang = 'en') => {
      const d = document.createElement('p');
      d.lang = lang;
      d.innerHTML = html;
      document.body.append(d);
      return d;
    };
    const split = (el: HTMLElement, by: 'char' | 'word') => (window as any).splitText(el, by) as HTMLElement[];
    const emoji = make('a\u{1F468}\u200D\u{1F469}\u200D\u{1F467}b e\u0301');
    const ec = split(emoji, 'char').map(x => x.textContent);
    const ar = make('\u0645\u0631\u062D\u0628\u0627 \u0628\u0627\u0644\u0639\u0627\u0644\u0645', 'ar');
    const arEls = split(ar, 'char');
    const em = make('one <em>two</em> three');
    const w = split(em, 'word');
    const twice = split(em, 'word').length;
    return { ec, arMode: ar.dataset.split, arCount: arEls.length, arClass: arEls[0]?.className, w: w.map(x => x.textContent), twice, emSr: em.querySelector('.sr')!.innerHTML, emSplit: !!em.querySelector('.split em'), spaces: em.querySelector('.split')!.textContent };
  }, src);
  check('letters are whole graphemes (a family emoji and an accented letter stay in one piece)', r.ec.length === 4 && r.ec[1]!.length > 4 && r.ec[3]!.length === 2, JSON.stringify(r.ec));
  check('Arabic is split into words, never into letters', r.arMode === 'word' && r.arCount === 2 && r.arClass === 'wd', JSON.stringify([r.arMode, r.arCount, r.arClass]));
  check('inline emphasis survives in both copies', r.emSplit && r.emSr.includes('<em>two</em>'), r.emSr);
  check('words keep their spaces, and splitting twice changes nothing', r.w.join('|') === 'one|two|three' && r.twice === 3 && r.spaces === 'one two three', JSON.stringify(r));
  await ctx.close();
}

/* reduced motion: split, but plain */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(700);
  const o = await page.evaluate(() => {
    const w = document.querySelector<HTMLElement>('.state p:not(.by) .wd')!;
    return { op: getComputedStyle(w).opacity, an: getComputedStyle(w).animationName };
  });
  check('reduced motion: the statement is fully visible and still', o.op === '1' && o.an === 'none', JSON.stringify(o));
  await ctx.close();
}

check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
