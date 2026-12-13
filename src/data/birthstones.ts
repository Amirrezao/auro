import { app } from '../core/store';
import { CUSTOM } from './catalogue';
import type { BirthMonth } from '../types';
import { imageId, picture } from '../ui/picture';

/* ---------- birthstones ---------- */
Object.assign(CUSTOM, {
  garnet: { name: 'Garnet', h: 350, s: 72, l: 24, amp: 18 },
  aquamarine: { name: 'Aquamarine', h: 192, s: 58, l: 64, amp: 14 },
  peridot: { name: 'Peridot', h: 80, s: 72, l: 46, amp: 18 },
  tourmaline: { name: 'Pink tourmaline', h: 334, s: 62, l: 64, amp: 15 },
  citrine: { name: 'Citrine', h: 40, s: 88, l: 54, amp: 18 },
  tanzanite: { name: 'Tanzanite', h: 250, s: 56, l: 42, amp: 19 },
});
export const BIRTH: BirthMonth[] = [
  {
    m: 'January',
    s: 'garnet',
    n: 'Garnet',
    cut: 'round',
    t: 'A deep wine red, long said to keep travellers safe and friendships steady.',
    hd: '6.5–7.5',
    sim: ['ruby'],
  },
  {
    m: 'February',
    s: 'amethyst',
    n: 'Amethyst',
    cut: 'oval',
    t: 'Violet quartz, linked since antiquity with calm and a clear head.',
    hd: '7',
  },
  {
    m: 'March',
    s: 'aquamarine',
    n: 'Aquamarine',
    cut: 'emerald',
    t: 'Sea-blue beryl, a close cousin of emerald, said to bring courage at sea.',
    hd: '7.5–8',
    sim: ['sapphire'],
  },
  {
    m: 'April',
    s: 'diamond',
    n: 'Diamond',
    cut: 'round',
    t: 'The hardest natural material on earth, and the classic promise of lasting love.',
    hd: '10',
  },
  {
    m: 'May',
    s: 'emerald',
    n: 'Emerald',
    cut: 'emerald',
    t: 'The green of early spring, prized in ancient Egypt long before it reached Europe.',
    hd: '7.5–8',
  },
  {
    m: 'June',
    s: 'moonstone',
    n: 'Moonstone',
    cut: 'cab',
    t: 'A soft blue light that drifts across the stone as it moves, called adularescence.',
    hd: '6–6.5',
    sim: ['diamond'],
    also: ['Pearl', 'Alexandrite'],
  },
  {
    m: 'July',
    s: 'ruby',
    n: 'Ruby',
    cut: 'cushion',
    t: 'The red variety of corundum, second only to diamond in hardness.',
    hd: '9',
  },
  {
    m: 'August',
    s: 'peridot',
    n: 'Peridot',
    cut: 'oval',
    t: 'Lime-green olivine. Crystals of it have even been found inside meteorites.',
    hd: '6.5–7',
    sim: ['emerald'],
    also: ['Spinel'],
  },
  {
    m: 'September',
    s: 'sapphire',
    n: 'Sapphire',
    cut: 'oval',
    t: 'Corundum in every colour except red, and best loved in deep blue.',
    hd: '9',
  },
  {
    m: 'October',
    s: 'tourmaline',
    n: 'Pink tourmaline',
    cut: 'cushion',
    t: 'A rosy stone. Some crystals grow in two colours at once.',
    hd: '7–7.5',
    sim: ['morganite'],
    also: ['Opal'],
  },
  {
    m: 'November',
    s: 'citrine',
    n: 'Citrine',
    cut: 'cushion',
    t: 'Golden quartz, the colour of low autumn sunlight.',
    hd: '7',
    sim: ['morganite'],
    also: ['Topaz'],
  },
  {
    m: 'December',
    s: 'tanzanite',
    n: 'Tanzanite',
    cut: 'oval',
    t: 'Violet-blue, and mined in only one small area of northern Tanzania.',
    hd: '6–7',
    sim: ['sapphire', 'amethyst'],
    also: ['Turquoise', 'Blue zircon'],
  },
];
app.bMonth = new Date().getMonth();
/** "june" for the address */
export const monthSlug = (i: number) => BIRTH[i].m.toLowerCase();
/** the month an address names, or null */
export const monthFrom = (search: string) => {
  const i = BIRTH.findIndex(b => b.m.toLowerCase() === new URLSearchParams(search).get('month'));
  return i < 0 ? null : i;
};
if (typeof location !== 'undefined' && /\/birthstones\/?(index\.html)?$/.test(location.pathname))
  app.bMonth = monthFrom(location.search) ?? app.bMonth;
/* birthstones: real photos for every month */
export function bGem(b: BirthMonth) {
  return picture(imageId('stone-' + b.s), { size: 'core', cls: 'photo', alt: b.n, lazy: true });
}
export function bMini(b: BirthMonth) {
  return picture(imageId('stone-' + b.s), { size: 'month', cls: 'photo bmini', lazy: true });
}
