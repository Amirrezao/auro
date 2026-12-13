import { app } from '../core/store';
import { P, STONES } from './catalogue';
import type { GiftAnswers, Piece } from '../types';

export interface GiftQuestion {
  k: string;
  q: string;
  /** Options: value, label, hint. */
  o: [string, string, string][];
}

/* ---------- gift finder ---------- */
export const GIFT_QUESTIONS: GiftQuestion[] = [
  {
    k: 'who',
    q: 'Who is it for?',
    o: [
      ['partner', 'A partner', 'Someone you love'],
      ['mother', 'A mother', 'Or a grandmother'],
      ['friend', 'A friend', 'Or a sister'],
      ['me', 'Myself', 'You deserve it'],
    ],
  },
  {
    k: 'occ',
    q: 'What is the occasion?',
    o: [
      ['engagement', 'Engagement', 'The big question'],
      ['anniversary', 'Anniversary', 'Another year together'],
      ['birthday', 'Birthday', 'A year older'],
      ['because', 'Just because', 'No reason needed'],
    ],
  },
  {
    k: 'budget',
    q: 'What would you like to spend?',
    o: [
      ['low', 'Under £3,000', 'Earrings and pendants'],
      ['mid', '£3,000 to £6,000', 'Most rings and pendants'],
      ['high', 'Over £6,000', 'Statement pieces'],
      ['any', 'No limit', 'Show me everything'],
    ],
  },
  {
    k: 'col',
    q: 'Which colour do they love?',
    o: [
      ['green', 'Green', 'Emerald'],
      ['red', 'Red', 'Ruby'],
      ['blue', 'Blue', 'Sapphire'],
      ['violet', 'Violet or pink', 'Amethyst, morganite'],
      ['white', 'Colourless', 'Diamond'],
      ['any', 'Surprise me', 'We will choose'],
    ],
  },
];
const GCOL: Record<string, string[]> = {
  green: ['emerald'],
  red: ['ruby'],
  blue: ['sapphire'],
  violet: ['amethyst', 'morganite'],
  white: ['diamond'],
};
export const GICON: Record<string, string> = {
  partner: 'ruby',
  mother: 'emerald',
  friend: 'morganite',
  me: 'diamond',
  engagement: 'diamond',
  anniversary: 'sapphire',
  birthday: 'amethyst',
  because: 'emerald',
  low: 'amethyst',
  mid: 'sapphire',
  high: 'diamond',
  any: 'ruby',
  green: 'emerald',
  red: 'ruby',
  blue: 'sapphire',
  violet: 'amethyst',
  white: 'diamond',
};
/** the colour answer that matches a stone */
export const GCOLOF: Record<string, string> = {
  emerald: 'green',
  ruby: 'red',
  sapphire: 'blue',
  amethyst: 'violet',
  morganite: 'violet',
  diamond: 'white',
};
app.gf = { step: 0 };
/** The answers live in the address, so the picks can be shared, reloaded and gone back to. Only real answers count; a
    link may carry just some of them (the birthstone page sends the colour), and the questions still unanswered are asked. */
export function giftFromURL(search: string) {
  const q = new URLSearchParams(search);
  const gf: GiftAnswers = { step: 0 };
  for (const g of GIFT_QUESTIONS) {
    const v = q.get(g.k);
    if (v && g.o.some(o => o[0] === v)) gf[g.k] = v;
  }
  const first = GIFT_QUESTIONS.findIndex(g => !gf[g.k]);
  gf.step = first < 0 ? GIFT_QUESTIONS.length : first;
  return gf;
}
export function giftQuery(gf: GiftAnswers = app.gf) {
  const q = new URLSearchParams();
  for (const g of GIFT_QUESTIONS) if (gf[g.k]) q.set(g.k, String(gf[g.k]));
  if (gf.more) q.set('more', '1');
  const s = q.toString();
  return s ? '?' + s : '';
}
if (typeof location !== 'undefined' && /\/gifts\/?(index\.html)?$/.test(location.pathname)) {
  app.gf = giftFromURL(location.search);
  if (app.gf.step === GIFT_QUESTIONS.length && new URLSearchParams(location.search).get('more') === '1')
    app.gf.more = 1;
}
export function giftPick() {
  const inB = (p: Piece) =>
    app.gf.budget === 'low'
      ? p.price < 3000
      : app.gf.budget === 'mid'
        ? p.price >= 3000 && p.price <= 6000
        : app.gf.budget === 'high'
          ? p.price > 6000
          : true;
  const score = (p: Piece) => {
    let s = 0;
    const why: string[] = [];
    if (app.gf.col && app.gf.col !== 'any') {
      if (GCOL[app.gf.col].includes(p.stone)) {
        s += 5;
        why.push(`${STONES[p.stone].name}, in the colour you chose`);
      }
    }
    if (inB(p)) {
      s += 4;
      if (app.gf.budget !== 'any') why.push('Within your budget');
    }
    const t = p.type,
      o = app.gf.occ,
      w = app.gf.who;
    if (o === 'engagement' && t === 'ring') {
      s += 6;
      why.push('A ring made for the question');
    }
    if (o === 'engagement' && t !== 'ring') s -= 4;
    if (o === 'anniversary' && (t === 'bracelet' || t === 'ring')) {
      s += 2;
      why.push('A classic anniversary piece');
    }
    if (o === 'birthday' && (t === 'pendant' || t === 'earrings')) {
      s += 2;
      why.push('An easy piece to wear every day');
    }
    if (o === 'because' && p.price < 4000) {
      s += 2;
      why.push('A thoughtful gift at a gentler price');
    }
    if (w === 'mother' && t !== 'ring') {
      s += 2;
      why.push('No ring size needed');
    }
    /* a ring for someone else: the size need not be right the first time */
    if (w !== 'me' && t === 'ring') why.push('Resized free within 60 days');
    if (w === 'friend' && p.price < 4000) s += 1;
    return { p, s, why: why.slice(0, 2) };
  };
  /* the same answers always give the same pieces: ties go to the lower price, then to the order of the collection */
  const ranked = P.map((p, i) => ({ ...score(p), i })).sort(
    (a, b) => b.s - a.s || a.p.price - b.p.price || a.i - b.i,
  );
  return ranked.slice(app.gf.more ? 3 : 0, app.gf.more ? 6 : 3);
}
export const GWHO: Record<string, string> = {
  partner: 'your partner',
  mother: 'your mother',
  friend: 'your friend',
  me: 'you',
};
export const GOCC: Record<string, string> = {
  engagement: 'an engagement',
  anniversary: 'an anniversary',
  birthday: 'a birthday',
  because: 'no particular reason',
};
