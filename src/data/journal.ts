import type { JournalEntry } from '../types';
/* ---------- journal ---------- */
export const JOURNAL: JournalEntry[] = [
  {
    slug: 'emerald-guide',
    title: 'How to judge a fine emerald',
    dek: 'Colour first, then the garden inside, then the treatment. A short guide to the green stone.',
    date: '4 November 2026',
    kind: 'Stone guide',
    sum: [
      'Judge colour first: a vivid green that stays green in daylight and in warm light.',
      'Inclusions (the jardin) are normal; open fractures that reach the surface are not.',
      'Ask how much oil or resin was used, and never clean an emerald in an ultrasonic or steam cleaner.',
    ],
    img: 'stone-emerald',
    h: 158,
    pieces: ['solenne', 'verdant', 'jardin'],
  },
  {
    slug: 'engagement-ring',
    title: 'Choosing an engagement ring',
    dek: 'Shape, the four Cs, the setting and the size, in the order that makes the decision easier.',
    date: '12 October 2026',
    kind: 'Buying guide',
    sum: [
      'Decide in order: shape, setting and metal, then the four Cs, and the size last.',
      'Spend on the cut first; G or H colour and VS2 or SI1 clarity usually look clean once set.',
      'Every Auro ring can be resized for free within 60 days.',
    ],
    img: 'solenne',
    h: 214,
    pieces: ['vesper', 'solenne', 'carmine'],
  },
  {
    slug: 'care',
    title: 'Caring for fine jewellery',
    dek: 'What to take off, how to clean each stone, and how to store pieces so they do not scratch each other.',
    date: '18 September 2026',
    kind: 'Care',
    sum: [
      'Put jewellery on last and take it off first; remove it for the gym, swimming and cleaning.',
      'Warm water and mild soap suit diamond, ruby and sapphire; emerald, pearl and opal need a damp cloth only.',
      'Store each piece on its own, keep the report and a photograph, and bring pieces in once a year for a free check.',
    ],
    img: 'riviere',
    h: 214,
    pieces: ['riviere', 'tide', 'iris'],
  },
];
export const jBySlug = (k: string) => JOURNAL.find(j => j.slug === k);
