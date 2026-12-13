import { app } from '../core/store';
import type {
  BagItem,
  BespokeConfig,
  CurrencyCode,
  Cut,
  Metal,
  MetalKey,
  Piece,
  PieceType,
  SizeScale,
  Stone,
  StoneColour,
} from '../types';
import { imageId } from '../ui/picture';

/* ---------- data ---------- */
export const STONES: Record<string, Stone> = {
  emerald: {
    name: 'Emerald',
    h: 158,
    s: 78,
    l: 34,
    amp: 20,
    rate: 2300,
    note: 'Colombian green, cut shallow to glow',
  },
  ruby: {
    name: 'Ruby',
    h: 345,
    s: 80,
    l: 38,
    amp: 20,
    rate: 2900,
    note: 'Unheated red with a soft inner fire',
  },
  sapphire: {
    name: 'Sapphire',
    h: 226,
    s: 76,
    l: 37,
    amp: 21,
    rate: 2400,
    note: 'Ceylon blue, bright even at dusk',
  },
  diamond: {
    name: 'Diamond',
    h: 214,
    s: 22,
    l: 82,
    amp: 14,
    fire: 38,
    rate: 5200,
    note: 'Graded F colour, VS1 or cleaner',
  },
  morganite: {
    name: 'Morganite',
    h: 14,
    s: 70,
    l: 76,
    amp: 13,
    rate: 600,
    note: 'Peach-pink beryl, warm on every skin',
  },
  amethyst: { name: 'Amethyst', h: 274, s: 60, l: 44, amp: 20, rate: 350, note: 'Deep Siberian violet' },
};
/** Extra colours used only for drawing (birthstones, the four Cs diamond). */
export const CUSTOM: Record<string, StoneColour> = {};
export const stoneOf = (k: string): StoneColour | undefined => STONES[k] || CUSTOM[k];
export const METALS: Record<MetalKey, Metal> = {
  yellow: {
    name: 'Yellow gold',
    c: ['#FBEBB8', '#D9B152', '#9A7226', '#E8C977'],
    g: ['#7A5A14', '#F7E3A1', '#C9A040', '#FFF6D2', '#B98B2E', '#F0D588', '#7A5A14'],
    dk: '#5E430C',
    lt: '#FFF3C4',
  },
  white: {
    name: 'White gold',
    c: ['#FFFFFF', '#CDD3DC', '#858E9C', '#E6EAF0'],
    g: ['#6E7785', '#FFFFFF', '#B9C1CC', '#FFFFFF', '#8D96A3', '#E9EDF2', '#6E7785'],
    dk: '#4E5663',
    lt: '#FFFFFF',
  },
  rose: {
    name: 'Rose gold',
    c: ['#FBDCCF', '#DD9E86', '#A0614C', '#F0BBA6'],
    g: ['#8A4E3C', '#FBDCCF', '#D08F78', '#FFEDE5', '#B87560', '#F3C4B2', '#8A4E3C'],
    dk: '#6B3828',
    lt: '#FFE9E0',
  },
};
export const SIZES: Partial<Record<PieceType, SizeScale>> = {
  ring: { label: 'Ring size', unit: 'UK', v: ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q'], d: 4 },
  pendant: { label: 'Chain length', unit: '', v: ['40 cm', '45 cm', '50 cm'], d: 1 },
  bracelet: { label: 'Wrist length', unit: '', v: ['16 cm', '17 cm', '18 cm'], d: 1 },
};
export const RINGTAB = [
  ['J', '49', '4¾', '15.7'],
  ['K', '50', '5¼', '16.1'],
  ['L', '51½', '5¾', '16.5'],
  ['M', '52½', '6¼', '16.9'],
  ['N', '54', '6¾', '17.3'],
  ['O', '55', '7¼', '17.7'],
  ['P', '56½', '7¾', '18.1'],
  ['Q', '57½', '8¼', '18.5'],
];
export const TYPES: Record<PieceType, string> = {
  ring: 'Rings',
  pendant: 'Necklaces',
  earrings: 'Earrings',
  bracelet: 'Bracelets',
};
export const P: Piece[] = [
  {
    id: 'solenne',
    name: 'Solenne ring',
    type: 'ring',
    cut: 'cushion',
    stone: 'emerald',
    metal: 'yellow',
    ct: '2.40 ct',
    price: 6400,
    pave: 1,
    setting: 'Four claws, trapezoid diamond sides, milgrain pavé shank',
    desc: 'A cushion emerald of deep Colombian green between two step-cut trapezoid diamonds. Fine milgrain edges a row of pavé down each side, and the inside of the band is left smooth for engraving.',
  },
  {
    id: 'vesper',
    name: 'Vesper ring',
    type: 'ring',
    cut: 'cushion',
    stone: 'ruby',
    metal: 'white',
    ct: '3.10 ct',
    price: 8400,
    halo: 1,
    pave: 1,
    setting: 'Double claws, diamond halo, three-row pavé shank',
    desc: 'A vivid cushion ruby held by paired claws inside a halo of diamonds. Three rows of pavé wrap the shank, so the ring sparkles from every side.',
  },
  {
    id: 'carmine',
    name: 'Carmine ring',
    type: 'ring',
    cut: 'cushion',
    stone: 'ruby',
    metal: 'yellow',
    ct: '2.20 ct',
    price: 6900,
    pave: 1,
    setting: 'Four claws, trapezoid diamond sides, milgrain pavé shank',
    desc: 'The sister of Solenne in unheated ruby. Two trapezoid diamonds frame a red that glows even in low light, with a tiny ruby set inside the band.',
  },
  {
    id: 'marea',
    name: 'Marea ring',
    type: 'ring',
    cut: 'cushion',
    stone: 'sapphire',
    metal: 'yellow',
    ct: '3.00 ct',
    price: 5950,
    setting: 'Four claws, trefoil diamond clusters',
    desc: 'A cornflower-blue cushion sapphire with a cluster of three diamonds on each shoulder, on a plain polished band.',
  },
  {
    id: 'lune',
    name: 'Lune pendant',
    type: 'pendant',
    cut: 'round',
    stone: 'diamond',
    metal: 'white',
    ct: '3.80 ct total',
    price: 7200,
    setting: 'Cluster of marquise and round diamonds',
    desc: 'A burst of marquise and round diamonds around a single brilliant, like frost on a moonlit window. It hangs from a fine cable chain.',
  },
  {
    id: 'verdant',
    name: 'Verdant pendant',
    type: 'pendant',
    cut: 'cushion',
    stone: 'emerald',
    metal: 'yellow',
    ct: '2.10 ct',
    price: 5600,
    halo: 1,
    setting: 'Diamond halo, pavé bails',
    desc: 'A cushion emerald in a halo of diamonds, joined to its chain by two pavé bars so it always sits straight.',
  },
  {
    id: 'ember',
    name: 'Ember pendant',
    type: 'pendant',
    cut: 'oval',
    stone: 'ruby',
    metal: 'yellow',
    ct: '1.30 ct',
    price: 3750,
    halo: 1,
    setting: 'Four claws, diamond halo',
    desc: 'An oval ruby in a ring of diamonds, on a chain fine enough to disappear against the skin.',
  },
  {
    id: 'tide',
    name: 'Tide pendant',
    type: 'pendant',
    cut: 'pear',
    stone: 'sapphire',
    metal: 'white',
    ct: '0.90 ct',
    price: 1950,
    setting: 'Three claws',
    desc: 'One pear sapphire held by three slim claws on a cable chain. Small enough to wear every day.',
  },
  {
    id: 'iris',
    name: 'Iris drops',
    type: 'earrings',
    cut: 'oval',
    stone: 'amethyst',
    metal: 'yellow',
    ct: '2 × 2.10 ct',
    price: 2450,
    setting: 'Rub-over collet, ball stud',
    desc: 'Oval amethysts of a violet so deep it turns almost blue indoors, each in a plain gold collar under a polished ball stud.',
  },
  {
    id: 'aurore',
    name: 'Aurore drops',
    type: 'earrings',
    cut: 'pear',
    stone: 'morganite',
    metal: 'rose',
    ct: '2 × 1.60 ct',
    price: 2900,
    setting: 'Rub-over collet, ball stud',
    desc: 'Peach-pink morganite pears in rose gold collars. Light enough to wear from morning to midnight.',
  },
  {
    id: 'jardin',
    name: 'Jardin bracelet',
    type: 'bracelet',
    cut: 'round',
    stone: 'emerald',
    metal: 'yellow',
    ct: '6.40 ct total',
    price: 7600,
    setting: 'Four-claw line, hidden clasp',
    desc: 'Round emeralds matched for colour from a single parcel of rough, graduated so the largest sit at the front of the wrist.',
  },
  {
    id: 'riviere',
    name: 'Rivière bracelet',
    type: 'bracelet',
    cut: 'round',
    stone: 'diamond',
    metal: 'white',
    ct: '7.20 ct total',
    price: 8900,
    setting: 'Four-claw line, hidden clasp',
    desc: 'A river of graduated round diamonds, each held in four claws and hinged so the line bends like fabric.',
  },
];
export const stoneImg = (k: string) => imageId('stone-' + k);
export const byId = (id: string) => P.find(p => p.id === id);
export const CUTNAME: Record<Cut, string> = {
  oval: 'Oval',
  round: 'Round brilliant',
  cushion: 'Cushion',
  emerald: 'Emerald cut',
  pear: 'Pear',
};
export const CUTSHORT: Record<Cut, string> = {
  oval: 'Oval',
  round: 'Round',
  cushion: 'Cushion',
  emerald: 'Emerald',
  pear: 'Pear',
};
export const CUR: Record<CurrencyCode, [string, number]> = {
  GBP: ['£', 1],
  USD: ['$', 1.27],
  EUR: ['€', 1.17],
};
app.cur = 'GBP';
app.lang = 'en';
export const fmt = (n: number) => CUR[app.cur][0] + Math.round(n * CUR[app.cur][1]).toLocaleString('en-GB');
export const short = (p: Piece) => `${CUTNAME[p.cut]} ${STONES[p.stone].name.toLowerCase()}, ${p.ct}`;
export const esc = (s: unknown) =>
  String(s == null ? '' : s).replace(
    /[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c as '&' | '<' | '>' | '"'],
  );
export const RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const dateIn = (d: number) =>
  new Date(Date.now() + d * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
export const defSize = (p: Piece): string | null => {
  const z = SIZES[p.type];
  return z ? z.v[z.d] : null;
};
export const HEART =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2 0 3.6 1 5.4 3 1.8-2 3.4-3 5.4-3 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>';

/* bespoke pieces are built from a configuration */
export function bProd(c: BespokeConfig): Piece {
  const st = STONES[c.stone],
    two = c.type === 'earrings',
    T = (
      { ring: ['ring', 900], pendant: ['pendant', 700], earrings: ['drops', 1100] } as Record<
        string,
        [string, number]
      >
    )[c.type];
  const price =
    Math.round((T[1] + st.rate * Math.pow(c.ct, 1.35) * (two ? 2 : 1) + (c.halo ? 650 : 0)) / 50) * 50;
  return {
    id: 'bespoke',
    bespoke: 1,
    name: `Bespoke ${st.name.toLowerCase()} ${T[0]}`,
    type: c.type,
    cut: c.cut,
    stone: c.stone,
    metal: c.metal || 'yellow',
    ct: (two ? '2 × ' : '') + c.ct.toFixed(2) + ' ct',
    price,
    halo: c.halo ? 1 : 0,
    pave: c.halo ? 1 : 0,
    scale: Math.max(0.78, Math.min(two ? 1.05 : 1.18, Math.cbrt(c.ct / 1.5))),
    setting: c.halo ? 'Diamond halo' : 'Four claws',
  };
}
/** The piece a bag line refers to. Lines are checked when the bag loads, so the piece always exists. */
export const resolve = (i: BagItem): Piece => (i.id === 'bespoke' && i.cfg ? bProd(i.cfg) : byId(i.id)!);
export const hrefOf = (i: BagItem) => (i.id === 'bespoke' ? '#bespoke' : '#piece-' + i.id);
