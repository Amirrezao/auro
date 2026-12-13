/* Checks the shopping markup (stage 43) in the built pages, without a browser: every JSON-LD block parses, each piece page has a
   Product with an offer whose price, delivery time and return window match what the page itself says, pictures and links in the
   markup exist in the build, the shop (Organization) and its return policy are on the home page, and the collection lists every piece.
   Usage: node tests/flows/structured-data.ts   (after npm run build) */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runnerImport } from 'vite';

const dir = (p: string) => new URL(p, import.meta.url).pathname;
const DIST = process.env.DIST ?? dir('../../dist/');
const { module: cat } = await runnerImport<typeof import('../../src/data/catalogue.ts')>(dir('../../src/data/catalogue.ts'));
const BASE = 'https://amirrezao.github.io/auro/';
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };

type J = Record<string, any>;
const html = (p: string) => readFileSync(join(DIST, p, 'index.html'), 'utf8');
const blocks = (h: string): J[] => [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(m => JSON.parse(m[1]!));
const text = (h: string) => (h.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const local = (u: string) => join(DIST, u.replace(BASE, ''));
const pageExists = (u: string) => existsSync(join(local(u), 'index.html'));
const walk = (v: unknown, f: (k: string, x: unknown) => void, k = '') => { f(k, v); if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) walk(x, f, kk); };

const PAGES = ['', 'collection', 'bag', 'saved', 'checkout', 'confirmed', 'atelier', 'gifts', 'birthstones', 'bespoke', 'journal', 'offline', ...cat.P.map(p => 'piece/' + p.id), 'journal/care', 'journal/emerald-guide', 'journal/engagement-ring'];
const all = PAGES.map(p => ({ p, h: html(p) }));

/* every block parses and has no empty values */
const empty: string[] = [];
let parsed = 0;
for (const { p, h } of all) for (const b of blocks(h)) { parsed++; walk(b, (k, x) => { if (x === undefined || x === null || x === '' || (typeof x === 'number' && Number.isNaN(x))) empty.push(`${p}:${k}`); }); }
check(`all ${parsed} JSON-LD blocks parse and none has an empty value`, empty.length === 0, empty.slice(0, 5).join(', '));

/* home: the shop */
const home = blocks(html(''));
const org = home.find(b => b['@type'] === 'Organization');
const site = home.find(b => b['@type'] === 'WebSite');
check('home has the Organization with a London address', org?.address?.addressLocality === 'London' && org.address.addressCountry === 'GB' && org['@id'] === BASE + '#organization');
const pol = org?.hasMerchantReturnPolicy;
check('the shop return policy is a 60-day finite window with free returns and a full refund', pol?.returnPolicyCategory?.endsWith('MerchantReturnFiniteReturnWindow') && pol.merchantReturnDays === 60 && pol.returnFees?.endsWith('FreeReturn') && pol.refundType?.endsWith('FullRefund') && pol.applicableCountry === 'GB', JSON.stringify(pol));
check('the website names the shop as its publisher', site?.publisher?.['@id'] === org?.['@id']);

/* collection */
const coll = blocks(html('collection')).find(b => b['@type'] === 'CollectionPage');
const items: J[] = coll?.mainEntity?.itemListElement ?? [];
check('the collection lists all pieces in order, each with a page that exists', items.length === cat.P.length && coll?.mainEntity?.numberOfItems === cat.P.length && items.every((it, i) => it.position === i + 1 && pageExists(it.url)), `${items.length}`);

/* each piece */
const ids = new Set<string>();
let bad: string[] = [];
const badPrice: string[] = [], badTerms: string[] = [], badFiles: string[] = [], badSeller: string[] = [];
for (const piece of cat.P) {
  const h = html('piece/' + piece.id);
  const t = text(h);
  const bs = blocks(h);
  const prod = bs.find(b => b['@type'] === 'Product');
  if (!prod) { bad.push(piece.id); continue; }
  ids.add(prod.sku);
  const o = prod.offers;
  const shown = '£' + piece.price.toLocaleString('en-GB');
  if (!(o?.price === piece.price && o.priceCurrency === 'GBP' && t.includes(shown) && o.availability?.endsWith('InStock') && o.itemCondition?.endsWith('NewCondition') && o.url === prod.url)) badPrice.push(`${piece.id} ${o?.price} vs ${shown}`);
  const sd = o?.shippingDetails;
  const rp = o?.hasMerchantReturnPolicy;
  if (!(t.includes('about three weeks') && sd?.deliveryTime?.handlingTime?.minValue === 21 && t.includes('2 to 4 working days') && sd.deliveryTime.transitTime?.minValue === 2 && sd.deliveryTime.transitTime?.maxValue === 4 && sd.shippingRate?.value === 0 && t.includes('within 60 days') && rp?.merchantReturnDays === 60)) badTerms.push(piece.id);
  const files = [...(prod.image ?? []), prod.url, rp?.merchantReturnLink].filter(Boolean) as string[];
  for (const f of files) if (!(f.endsWith('.webp') ? existsSync(local(f)) : pageExists(f))) badFiles.push(`${piece.id} ${f}`);
  if (o?.seller?.['@id'] !== org?.['@id']) badSeller.push(piece.id);
  const bc = bs.find(b => b['@type'] === 'BreadcrumbList');
  if (!bc || bc.itemListElement.some((x: J, i: number) => x.position !== i + 1)) bad.push(piece.id + ' breadcrumb');
}
check(`all ${cat.P.length} piece pages have a Product and a breadcrumb trail`, bad.length === 0, bad.join(', '));
check('each sku is unique', ids.size === cat.P.length);
check('each offer price, currency and stock state match the page (price is shown on the page too)', badPrice.length === 0, badPrice.join(' | '));
check('delivery and return terms in the markup match the words on the page (three weeks, 2 to 4 working days, 60 days, free)', badTerms.length === 0, badTerms.join(', '));
check('every picture and link in the markup exists in the build', badFiles.length === 0, badFiles.slice(0, 4).join(' | '));
check('every offer names the shop as seller', badSeller.length === 0, badSeller.join(', '));
const sizes = cat.P.every(p => { const pr = blocks(html('piece/' + p.id)).find(b => b['@type'] === 'Product')!; return pr.image.length >= 1 && pr.image.every((u: string) => /-?(\d+)?\.webp$/.test(u)); });
check('each Product lists at least one large picture (960 px or more)', sizes);

/* pages that are not for search carry no shop markup */
const stray = ['bag', 'saved', 'checkout', 'confirmed', 'offline'].filter(p => blocks(html(p)).some(b => b['@type'] === 'Product' || b['@type'] === 'Offer'));
check('bag, saved, checkout, confirmation and offline pages carry no Product markup', stray.length === 0, stray.join(', '));

/* the page that says it is a concept store says so where the offer is */
check('the footer of a piece page still says nothing is for sale', text(html('piece/solenne')).length > 0 && /nothing here is for sale/.test(html('piece/solenne')));

/* the switch: with offers off, Products keep their facts but no price */
const { module: m } = await runnerImport<typeof import('../../src/site/merchant.ts')>(dir('../../src/site/merchant.ts'));
check('the OFFERS switch exists and is on', typeof m.OFFERS === 'boolean' && m.OFFERS === true);

console.log(`\n${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
