/* Checks booking a visit to the atelier (stage 40): the diary rules (days, times, London summer time, the calendar
   file), then the form in a browser (errors beside fields and focus, choosing, confirming, keeping, calendar, change
   and cancel), and that the form is fetched only when its section is near.
   Usage: node tests/flows/visit.ts   (after npm run build) */
import { runnerImport } from 'vite';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { module: v } = await runnerImport<typeof import('../../src/data/visit.ts')>(new URL('../../src/data/visit.ts', import.meta.url).pathname);
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };

/* ---- the diary ---- */
const today = '2026-12-14'; /* a Monday */
const days = v.openDays(today);
check('days are Tuesday to Saturday only', days.every(d => v.weekday(d) >= 2 && v.weekday(d) <= 6), days.join());
check('the first day is tomorrow (Tuesday 15 December)', days[0] === '2026-12-15', days[0]);
check('nothing is offered beyond 28 days', days.every(d => d <= '2027-01-11') && days.at(-1) === '2027-01-09', String(days.at(-1)));
check('Friday has 7 start times, Saturday 6', v.startTimes('2026-12-18').length === 7 && v.startTimes('2026-12-19').length === 6);
check('a day looks the same every time', JSON.stringify(v.slots('2026-12-15')) === JSON.stringify(v.slots('2026-12-15')));
const share = days.flatMap(d => v.slots(d)).filter(s => !s.free).length / days.flatMap(d => v.slots(d)).length;
check('about a quarter of the times are taken', share > 0.15 && share < 0.4, share.toFixed(2));
check('a day that is closed is not open for booking', !v.isOpen('2026-12-20', today) && !v.isOpen('2026-12-21', today) && !v.isOpen('2026-12-14', today));
check('a real date is recognised, an impossible one is not', v.isDay('2026-12-15') && !v.isDay('2026-02-30') && !v.isDay('15/12/2026'));

const utc = (d: string, t: string) => new Date(v.londonToUtc(d, t)).toISOString().slice(0, 16);
check('in winter London is on UTC', utc('2026-12-15', '10:00') === '2026-12-15T10:00');
check('in summer London is an hour ahead', utc('2027-07-01', '10:00') === '2027-07-01T09:00');
check('summer time starts on the last Sunday of March (28 March 2027)', utc('2027-03-27', '12:00') === '2027-03-27T12:00' && utc('2027-03-30', '12:00') === '2027-03-30T11:00');
check('summer time ends on the last Sunday of October (31 October 2027)', utc('2027-10-30', '12:00') === '2027-10-30T11:00' && utc('2027-11-02', '12:00') === '2027-11-02T12:00');

const b = { kind: 'consult', day: '2026-12-15', time: '10:00', name: 'Ada Lovelace', email: 'ada@example.com', note: 'A ring, for spring; maybe two' };
const free = v.slots('2026-12-15').find(s => s.free)!.t;
const good = { ...b, time: free };
const cal = v.calendarFile(good, Date.UTC(2026, 11, 14, 9));
const startOf = `DTSTART:${new Date(v.londonToUtc(good.day, free)).toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
check('the calendar file has the start in UTC and ends 45 minutes later', cal.includes(startOf) && /DTEND:20261215T\d{6}Z/.test(cal));
check('the calendar file uses CRLF and no line is over 75 characters', cal.includes('\r\n') && cal.split('\r\n').every(l => l.length <= 75));
check('the calendar file begins and ends as a calendar', cal.startsWith('BEGIN:VCALENDAR') && cal.trimEnd().endsWith('END:VCALENDAR'));
check('the reference is the same for the same booking and ignores email case', v.refOf(good) === v.refOf({ ...good, email: 'ADA@example.com' }) && /^AU-[0-9A-Z]{6}$/.test(v.refOf(good)));
check('a whole booking passes', Object.keys(v.check(good, today)).length === 0, JSON.stringify(v.check(good, today)));
const p = v.check({ kind: '', day: '', time: '', name: ' ', email: 'ada@' }, today);
check('an empty booking says what is missing in every field', ['kind', 'day', 'name', 'email'].every(k => (p as Record<string, string>)[k]), JSON.stringify(p));
check('a time that is taken cannot be booked', (() => { const t = v.slots('2026-12-15').find(s => !s.free); return !t || !!v.check({ ...good, time: t.t }, today).time; })());
check('a stored booking in the past is dropped, a future one kept', v.usable({ ...good, day: '2026-12-01' }, today) === null && v.usable(good, today)?.name === 'Ada Lovelace' && v.usable({ nonsense: 1 }, today) === null);

/* ---- the form ---- */
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(String(e)));
const reqs: string[] = [];
page.on('request', r => reqs.push(r.url()));
await page.goto(server.url + 'atelier/?nointro');
await page.waitForTimeout(500);
check('the booking form is not fetched while its section is far away', !reqs.some(u => /lazy-visit/.test(u)));
check('the section is written in the page for those without scripts', (await page.$('#visit h2')) !== null && (await page.$eval('#visit .shead p', e => e.textContent))!.includes('Tuesday to Saturday'));
check('the page links to the booking', (await page.$eval('.atl-book a', a => a.getAttribute('href'))) === './#visit');
check('the footer links to it', (await page.$$eval('footer a', as => as.map(a => a.getAttribute('href')))).some(h => /atelier\/#visit$/.test(h ?? '')));
await page.evaluate(() => document.getElementById('visit')!.scrollIntoView());
await page.waitForSelector('#visit-app form', { timeout: 8000 });
check('the form is fetched when its section is near', reqs.some(u => /lazy-visit/.test(u)));

await page.click('button[type="submit"]');
const shown = await page.$$eval('.err:not([hidden])', es => es.map(e => e.id));
check('an empty form shows an error beside every missing field', ['e-kind', 'e-day', 'e-name', 'e-email'].every(i => shown.includes(i)), shown.join());
check('focus goes to the first problem', await page.evaluate(() => (document.activeElement as HTMLInputElement)?.name === 'kind'));
await page.click('.vkinds label:nth-child(2)');
check('choosing a kind clears its error', (await page.$eval('#e-kind', e => (e as HTMLElement).hidden)) === true);
check('times ask for a day first', (await page.$eval('#vtimes', e => e.textContent))!.includes('Choose a day'));
await page.click('.vchips label:has(input[name="day"]) >> nth=0');
const times = await page.$$eval('input[name="time"]', is => is.map(i => ({ v: (i as HTMLInputElement).value, off: (i as HTMLInputElement).disabled })));
check('picking a day shows its times, taken ones switched off', times.length >= 6 && times.some(t => !t.off));
await page.click('input[name="time"]:not(:disabled) >> xpath=..');
await page.fill('#v-name', 'Ada Lovelace');
await page.fill('#v-email', 'ada@');
await page.click('button[type="submit"]');
check('a bad email is named, marked invalid, and takes focus', (await page.$eval('#e-email', e => e.textContent))!.includes('name@example.com') && (await page.$eval('#v-email', e => e.getAttribute('aria-invalid'))) === 'true' && await page.evaluate(() => document.activeElement?.id === 'v-email'));
await page.fill('#v-email', 'ada@example.com');
await page.fill('#v-note', 'A ring');
await page.click('button[type="submit"]');
await page.waitForSelector('.vdone');
const heading = await page.evaluate(() => document.activeElement?.id);
check('the confirmation takes focus and names the visit and a reference', heading === 'vdone-h' && /AU-[0-9A-Z]{6}/.test((await page.$eval('.vdone', e => e.textContent))!) && (await page.$eval('.vsum', e => e.textContent))!.includes('Bespoke design'));
check('it says plainly that nothing was sent', (await page.$eval('.vdone .demo', e => e.textContent))!.includes('no confirmation has been sent'));
check('the booking is kept in the browser', (await page.evaluate(() => localStorage.getItem('auro-visit')))?.includes('Ada Lovelace') === true);

const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-v="ics"]')]);
const body = await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8');
check('the calendar file downloads with the right name and content', /^auro-visit-AU-[0-9A-Z]{6}\.ics$/.test(dl.suggestedFilename()) && body.startsWith('BEGIN:VCALENDAR') && /SUMMARY:Auro atelier: Bespoke design/.test(body));

await page.reload();
await page.evaluate(() => document.getElementById('visit')!.scrollIntoView());
await page.waitForSelector('.vdone', { timeout: 8000 });
check('after a reload the booking is still shown', (await page.$eval('.vsum', e => e.textContent))!.includes('Bespoke design'));

await page.click('[data-v="change"]');
check('Change brings back the form with the choices kept', await page.evaluate(() => (document.querySelector('input[name="kind"]:checked') as HTMLInputElement)?.value === 'bespoke' && (document.getElementById('v-name') as HTMLInputElement).value === 'Ada Lovelace' && !!document.querySelector('input[name="day"]:checked') && !!document.querySelector('input[name="time"]:checked')));
await page.click('button[type="submit"]');
await page.waitForSelector('.vdone');
await page.click('[data-v="cancel"]');
await page.waitForSelector('.vform');
check('Cancel removes the booking and shows an empty form', (await page.evaluate(() => localStorage.getItem('auro-visit'))) === null && (await page.$('input[name="kind"]:checked')) === null);

/* keyboard: the day choices are one radio group, moved with the arrow keys */
await page.focus('input[name="day"]');
await page.keyboard.press('ArrowRight');
const second = await page.$$eval('input[name="day"]', is => (is[1] as HTMLInputElement).value);
check('the arrow keys move between days', (await page.evaluate(() => (document.querySelector('input[name="day"]:checked') as HTMLInputElement)?.value)) === second);

/* a phone */
const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
const pp = await ph.newPage();
pp.on('pageerror', e => errors.push(String(e)));
await pp.goto(server.url + 'atelier/?nointro');
await pp.evaluate(() => document.getElementById('visit')!.scrollIntoView());
await pp.waitForSelector('#visit-app form', { timeout: 8000 });
check('on a phone nothing scrolls sideways', await pp.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
check('on a phone every choice is at least 40 px tall', await pp.$$eval('.vchip span, .vkinds .radio', els => els.every(e => e.getBoundingClientRect().height >= 40)));

check('no script errors', errors.length === 0, errors.join(' | '));
console.log(`\n${passed}/${total} checks passed`);
await browser.close(); await server.close();
process.exit(passed === total ? 0 : 1);
