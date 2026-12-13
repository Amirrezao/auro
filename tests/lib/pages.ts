/** Every route of the site, relative to the base path. */
export const PAGES: string[] = [
  '',
  'collection/',
  'bespoke/',
  'gifts/',
  'birthstones/',
  'journal/',
  'journal/emerald-guide/',
  'journal/engagement-ring/',
  'journal/care/',
  'atelier/',
  'saved/',
  'bag/',
  'checkout/',
  'confirmed/',
  '404.html',
  ...['solenne', 'lune', 'jardin', 'marea', 'carmine', 'riviere', 'vesper', 'tide', 'verdant', 'aurore', 'ember', 'iris'].map(
    id => `piece/${id}/`,
  ),
];

/** The pages that matter most for first impressions and sales. */
export const KEY_PAGES: string[] = ['', 'collection/', 'piece/solenne/', 'bespoke/', 'checkout/'];

export interface DeviceSpec {
  name: string;
  /** Name in Playwright's device registry, or null for a plain desktop window. */
  profile: string | null;
  width?: number;
  height?: number;
}

/** The test matrix: two phones, one Android flagship, a tablet and two desktop sizes. */
export const DEVICES: DeviceSpec[] = [
  { name: 'iphone-se', profile: 'iPhone SE' },
  { name: 'iphone-15', profile: 'iPhone 15' },
  { name: 'pixel-8', profile: 'Pixel 8' },
  { name: 'galaxy-s24', profile: 'Galaxy S24' },
  { name: 'ipad-pro-11', profile: 'iPad Pro 11' },
  { name: 'laptop', profile: null, width: 1280, height: 800 },
  { name: 'desktop', profile: null, width: 1920, height: 1080 },
];
