/* Pictures. One function turns an image id into <picture> markup with AVIF and WebP sources at every built width,
   the picture's own width and height (so the page does not jump when it arrives) and a `sizes` hint that tells the
   browser how wide the picture will be drawn, so a phone is not sent the file meant for a large screen. */
import { ROOT } from '../core/links';
import { IMAGES, type ImageId } from '../data/image-manifest';

/** How wide each kind of picture is drawn, read from the layout: the browser picks the smallest file that is sharp enough. */
export const SIZES = {
  /** Product card in the grid. */
  card: '(min-width:700px) 16vw, 32vw',
  /** Main picture on a piece page. */
  stage: '(min-width:900px) 40vw, 70vw',
  /** Small thumbnail in the bag, search, checkout. */
  thumb: '96px',
  /** Picture in the quick look and the menu. */
  panel: '(min-width:900px) 34vw, 70vw',
  /** The ring at the top of the home page. */
  hero: '(min-width:900px) 56vw, 83vw',
  /** Featured piece in a room of the home page. */
  room: '(min-width:900px) 32vw, 70vw',
  /** Loose stone beside it. */
  loose: '(min-width:900px) 9vw, 17vw',
  /** Stone in the stone grid. */
  stone: '(min-width:900px) 5.5vw, 16vw',
  /** Small stone, such as the four on a tile or a birthstone mini. */
  mini: '(min-width:900px) 9vw, 17vw',
  /** Birthstone month in the row of twelve. */
  month: '(min-width:900px) 4vw, 8vw',
  /** Large birthstone in the middle of the birthstones page. */
  core: '(min-width:900px) 15vw, 40vw',
  /** Layers of the journey from rough stone to ring. */
  journey: '(min-width:900px) 38vw, 83vw',
  /** Picture that fills its frame edge to edge. */
  cover: '(min-width:900px) 50vw, 100vw',
  /** Wide strip. */
  strip: '(min-width:900px) 34vw, 80vw',
} as const;

export type PictureSlot = keyof typeof SIZES;

export interface PictureOptions {
  /** Which layout slot the picture sits in; see SIZES. */
  size: PictureSlot;
  alt?: string;
  /** Classes on the <img>. */
  cls?: string;
  /** Picture is below the first screen: load it when it is near. */
  lazy?: boolean;
  /** Picture is the largest thing on the first screen: fetch it first. */
  first?: boolean;
  /** Extra attributes, written as they should appear. */
  attrs?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The pictures that exist, as a type guard for ids that come from data. */
export const hasImage = (id: string): id is ImageId => id in IMAGES;

/** Address of the full-size WebP, for places that need one plain file (structured data, sharing). */
/** An image id from data, checked: a name with no picture behind it fails loudly instead of showing a broken image. */
export function imageId(id: string): ImageId {
  if (!hasImage(id)) throw new Error(`No picture named ${id} in assets/img`);
  return id;
}

export const imageURL = (id: ImageId) => `${ROOT}img/${id}.webp`;

export function picture(id: ImageId, o: PictureOptions) {
  const info = IMAGES[id];
  const set = (ext: 'avif' | 'webp') => info.widths.map(w => `${ROOT}img/${id}-${w}.${ext} ${w}w`).join(', ');
  const sizes = SIZES[o.size];
  const largest = info.widths[info.widths.length - 1];
  return (
    `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">` +
    `<img${o.cls ? ` class="${o.cls}"` : ''} src="${ROOT}img/${id}-${largest}.webp" srcset="${set('webp')}" sizes="${sizes}" ` +
    `width="${info.w}" height="${info.h}" alt="${esc(o.alt ?? '')}"` +
    `${o.lazy ? ' loading="lazy"' : ''}${o.first ? ' fetchpriority="high"' : ''} decoding="async"${o.attrs ? ' ' + o.attrs : ''}></picture>`
  );
}
