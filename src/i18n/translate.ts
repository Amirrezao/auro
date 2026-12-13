/* Translates the interface into the visitor's language, in place.
   The pages are written in English (so search engines read one language and every page works without scripts).
   When the visitor has chosen another language, this module is loaded once and:
   - replaces each piece of interface text (text nodes, and the aria-label, placeholder, title and alt attributes) that the
     dictionary knows, either exactly or through a pattern such as "Back to {0}";
   - turns dates and numbers into the language's own form (French spacing);
   - keeps watching, so a page drawn later, a dialog or a toast is translated the moment it appears.
   Product names, product descriptions and journal articles are not in the dictionary and stay as written. */
import type { Dict, Lang } from './types';
import '../styles/i18n.css';

const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
const SKIP = 'script,style,noscript,textarea,svg,[translate="no"]';
const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function start(lang: Lang) {
  if (lang === 'en') return;
  const dict: Dict = (await import('./fr')).default;
  const exact = new Map<string, string>();
  const patterns: { re: RegExp; out: string }[] = [];
  for (const [k, v] of Object.entries(dict.phrases)) {
    if (/\{\d\}/.test(k))
      patterns.push({ re: new RegExp('^' + escapeRe(k).replace(/\\\{\d\\\}/g, '([^.]+?)') + '$'), out: v });
    else exact.set(k, v);
  }
  const dayRe = new RegExp(
    `\\b(${DAYS_EN.join('|')}|${DAYS_EN.map(d => d.slice(0, 3)).join('|')})\\b(?= \\d)`,
    'g',
  );
  const monthRe = new RegExp(
    `(\\d) (${MONTHS_EN.join('|')}|${MONTHS_EN.map(m => m.slice(0, 3)).join('|')})\\b`,
    'g',
  );

  const core = (s: string, depth: number): string => {
    const key = s.replace(/\s+/g, ' ');
    const hit = exact.get(key);
    if (hit !== undefined) return hit;
    if (depth < 3) {
      for (const p of patterns) {
        const m = p.re.exec(key);
        if (m) return p.out.replace(/\{(\d)\}/g, (_, i) => core(m[+i + 1]!, depth + 1));
      }
      for (const sep of [' · ', ' | ']) {
        if (key.includes(sep)) {
          const parts = key.split(sep).map(x => core(x, depth + 1));
          if (parts.join(sep) !== key) return parts.join(sep);
        }
      }
      if (key.startsWith('/ ')) return '/ ' + core(key.slice(2), depth + 1);
    }
    return key
      .replace(dayRe, d => {
        const i = DAYS_EN.findIndex(x => x === d || x.slice(0, 3) === d);
        return (d.length === 3 ? dict.daysShort : dict.days)[i]!;
      })
      .replace(
        monthRe,
        (_, n, m) =>
          `${n} ${(m.length === 3 ? dict.monthsShort : dict.months)[MONTHS_EN.findIndex(x => x === m || x.slice(0, 3) === m)]}`,
      );
  };

  /** Numbers: French spacing and decimal comma. Codes such as AZ-196919 or SW1A are left alone. */
  const NUM = /(?<![A-Za-z0-9-])\d+(?:,\d{3})*(?:\.\d+)?(?![A-Za-z])/g;
  const numbers = (s: string) => s.replace(NUM, n => n.replace(/,/g, '\u202f').replace(/\./g, ','));

  const text = (s: string): string => {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
    if (!m[2]) return s;
    let c = m[2];
    c = numbers(core(c, 0));
    return m[1] + c + m[3];
  };

  /** A heading that was cut into letters or words for its entrance keeps a plain reading copy: translate that and drop the pieces. */
  const unsplit = (root: ParentNode) => {
    for (const el of root.querySelectorAll<HTMLElement>('[data-split]')) {
      const reading = el.querySelector(':scope > .sr');
      if (!reading) continue;
      const before = reading.textContent ?? '';
      if (text(before) === before) continue;
      el.replaceChildren(...reading.childNodes);
      delete el.dataset.split;
      el.style.removeProperty('--n');
    }
  };

  const attrs = (el: Element) => {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v) {
        const t = text(v);
        if (t !== v) el.setAttribute(a, t);
      }
    }
  };

  const walk = (root: Node) => {
    if (root.nodeType === 3) {
      const t = root as Text;
      if (t.parentElement?.closest(SKIP)) return;
      const v = text(t.data);
      if (v !== t.data) t.data = v;
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1 && (root as Element).closest(SKIP)) return;
    if (root.nodeType === 1 || root.nodeType === 9) unsplit(root as ParentNode);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n =>
        n.nodeType === 1 && (n as Element).matches(SKIP)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    if (root.nodeType === 1) attrs(root as Element);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.nodeType === 1) attrs(n as Element);
      else {
        const t = n as Text;
        const v = text(t.data);
        if (v !== t.data) t.data = v;
      }
    }
  };

  const root = document.documentElement;
  walk(root);
  root.classList.remove('i18n-wait');

  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') walk(m.target);
      else if (m.type === 'attributes' && !(m.target as Element).closest(SKIP)) attrs(m.target as Element);
    }
  }).observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
}
