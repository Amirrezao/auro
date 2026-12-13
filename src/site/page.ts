/* Writes the full HTML of one route: head with search and sharing data, the shared shell, and the content. */
import { ROOT, pathLinks } from '../core/links';
import { esc } from '../data/catalogue';
import { backBarHTML } from '../ui/back-nav';
import { after, before, headCommon } from './shell';
import { pageTransitions } from './page-transitions';
import { ROUTES, SITE_NAME, SITE_URL, type Route } from './routes';
import { speculationRules } from './speculation';

const OG_ALT = 'Auro, fine jewellery: an emerald ring on a deep green background';

/** JSON inside a <script> tag: "<" is escaped so text can never close the tag. */
const ldTag = (o: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

/** Where the site root is from this page. The not-found page can be served at any depth, so it uses the full path. */
const rootFrom = (r: Route) =>
  r.anyDepth ? ROOT : '../'.repeat(r.path.split('/').filter(Boolean).length) || './';

export function head(r: Route) {
  /** The not-found page is served at any wrong address, so it names no address of its own. */
  const url = r.anyDepth ? null : SITE_URL + r.path;
  const title = r.title ? `${r.title} | ${SITE_NAME}` : SITE_NAME;
  const t = esc(title);
  const d = esc(r.description);
  const ld = r.ld
    ? r.ld(url ?? SITE_URL)
    : [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: title,
          description: r.description,
          ...(url ? { url } : {}),
          isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
        },
      ];
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title>
<meta name="description" content="${d}">
<meta name="auro-root" content="${rootFrom(r)}">
${r.anyDepth ? `<meta name="auro-key" content="${r.key}">\n` : ''}
${r.noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta name="theme-color" content="#F4F4F2">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:type" content="website">
${url ? `<meta property="og:url" content="${url}">\n` : ''}<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:image" content="${SITE_URL}og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${OG_ALT}">
<meta name="twitter:card" content="summary_large_image">
${url ? `<link rel="canonical" href="${url}">\n` : ''}${ld.map(ldTag).join('\n')}
${headCommon(rootFrom(r))}
<link rel="expect" href="#main" blocking="render">
<script type="speculationrules">${JSON.stringify(speculationRules(ROOT, ROUTES))}</script>
<script>(${inline(earlyLanguage)})()</script>
<script>(${inline(pageTransitions)})()</script>`;
}

/** Content of <main> for a first visit: the back link to the page above, then the page itself. */
export const mainHTML = (r: Route) => pathLinks(backBarHTML(r.key) + r.body());

/** The header link of the current section carries aria-current, as the scripts would set it. */
const markNav = (html: string, nav?: string) =>
  nav ? html.replace(`data-nav="${nav}">`, `data-nav="${nav}" aria-current="page">`) : html;

/** Runs in <head> before the first paint: a visitor who chose French gets the right lang at once, and the page waits
    (at most 1.5 seconds) for its text to be translated instead of flashing English. */
const earlyLanguage = () => {
  try {
    const l = localStorage.getItem('auro-lang');
    if (l === 'fr') {
      const d = document.documentElement;
      d.lang = l;
      d.classList.add('i18n-wait');
      setTimeout(() => d.classList.remove('i18n-wait'), 1500);
    }
  } catch (e) {}
};

/** A function's source as a compact inline script: comments and indentation dropped. */
const inline = (fn: () => void) =>
  fn
    .toString()
    .replace(/^\s*\/\*\*.*\*\/\s*$/gm, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s*\/\/ [^'"`\n]*$/gm, '')
    .replace(/\n\s*/g, '\n')
    .replace(/\n+/g, '\n');

export function renderRoute(r: Route) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
${head(r)}
</head>
<body>
${markNav(before(ROOT, r.key === 'home'), r.nav)}<main id="main" tabindex="-1" style="outline:0">${mainHTML(r)}</main>
${after(ROOT)}
<script type="module" src="/src/main.ts"></script>
</body>
</html>
`;
}

export const routeByFile = (file: string) => ROUTES.find(r => r.file === file);
export { ROUTES, SITE_URL };
