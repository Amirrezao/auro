/* Image pipeline. Source pictures live in assets/img (any size, PNG, JPEG or WebP). At build time every picture is
   resized to a few widths and written as AVIF and WebP into dist/img, never enlarged past its own width. Encoded files
   are cached in node_modules/.cache, so a rebuild only encodes pictures that changed.
   The sizes found on disk are also written to src/data/image-manifest.ts so markup can carry width and height
   (no layout shift) and a matching srcset. In dev the same files are made on request. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, parse } from 'node:path';
import sharp from 'sharp';
import type { Plugin } from 'vite';

const SOURCE_DIR = 'assets/img';
const CACHE_DIR = 'node_modules/.cache/auro-img';
const MANIFEST = 'src/data/image-manifest.ts';
const EXTENSIONS = /\.(png|jpe?g|webp)$/i;

/** Widths worth offering. A step is skipped when it is within 10% of the picture's own width, which is offered instead. */
const STEPS = [420, 640, 960, 1280, 1600, 2000];
export const widthsFor = (width: number) => [...STEPS.filter(s => s < width * 0.9), width];

export const FORMATS = {
  avif: { mime: 'image/avif', options: { quality: 60, effort: 3 } },
  webp: { mime: 'image/webp', options: { quality: 78, effort: 5 } },
} as const;
/* Wide files are only fetched by large or very dense screens, where compression is hard to see: they get a lower quality. */
const LARGE = { from: 1280, avif: { quality: 50, effort: 3 }, webp: { quality: 70, effort: 5 } } as const;
const optionsFor = (format: Format, width: number) =>
  width >= LARGE.from ? LARGE[format] : FORMATS[format].options;
type Format = keyof typeof FORMATS;
/** Bump when the options above change, so cached files are made again. */
const RECIPE = 2;

interface Source {
  id: string;
  file: string;
  width: number;
  height: number;
  hash: string;
}

async function scan(root: string): Promise<Source[]> {
  const dir = join(root, SOURCE_DIR);
  const names = (await readdir(dir)).filter(n => EXTENSIONS.test(n)).sort();
  return Promise.all(
    names.map(async name => {
      const file = join(dir, name);
      const bytes = await readFile(file);
      const { width, height } = await sharp(bytes).metadata();
      if (!width || !height) throw new Error(`${name}: cannot read its size`);
      return {
        id: parse(name).name,
        file,
        width,
        height,
        hash: createHash('sha1').update(bytes).digest('hex').slice(0, 16),
      };
    }),
  );
}

/** Text of src/data/image-manifest.ts for the pictures found. */
function manifestText(sources: Source[]) {
  const rows = sources.map(
    s => `  '${s.id}': { w: ${s.width}, h: ${s.height}, widths: [${widthsFor(s.width).join(', ')}] },`,
  );
  return `/* Written by build/images.ts from assets/img. Do not edit by hand. */
export interface ImageInfo {
  /** Width and height of the source picture. */
  w: number;
  h: number;
  /** Widths that are built for it, smallest first; the last equals w. */
  widths: number[];
}

export const IMAGES = {
${rows.join('\n')}
} as const satisfies Record<string, ImageInfo>;

export type ImageId = keyof typeof IMAGES;
`;
}

async function encode(root: string, s: Source, width: number, format: Format): Promise<Buffer> {
  const key = createHash('sha1').update(`${RECIPE}|${s.hash}|${width}|${format}`).digest('hex').slice(0, 24);
  const cached = join(root, CACHE_DIR, `${s.id}-${width}-${key}.${format}`);
  try {
    return await readFile(cached);
  } catch {
    const image = sharp(s.file).resize({ width, withoutEnlargement: true });
    const out = await (
      format === 'avif' ? image.avif(optionsFor(format, width)) : image.webp(optionsFor(format, width))
    ).toBuffer();
    await mkdir(join(root, CACHE_DIR), { recursive: true });
    await writeFile(cached, out);
    return out;
  }
}

/** Runs async jobs with at most `limit` at a time. */
async function pool<T>(jobs: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const results: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < jobs.length) {
        const i = next++;
        results[i] = await jobs[i]!();
      }
    }),
  );
  return results;
}

/** File names a source produces: id-W.avif, id-W.webp for every width, and id.webp at full size. */
function outputs(s: Source) {
  const files: { name: string; width: number; format: Format }[] = [];
  for (const width of widthsFor(s.width))
    for (const format of ['avif', 'webp'] as const)
      files.push({ name: `${s.id}-${width}.${format}`, width, format });
  files.push({ name: `${s.id}.webp`, width: s.width, format: 'webp' });
  return files;
}

export function images(): Plugin {
  let root = process.cwd();
  let sources: Source[] = [];
  let base = '/';

  return {
    name: 'auro-images',
    async config(config) {
      root = config.root ? join(process.cwd(), config.root) : process.cwd();
      sources = await scan(root);
      const text = manifestText(sources);
      const path = join(root, MANIFEST);
      const current = await readFile(path, 'utf8').catch(() => '');
      if (current !== text) await writeFile(path, text);
    },
    configResolved(resolved) {
      base = resolved.base;
    },

    async generateBundle() {
      const started = Date.now();
      const jobs = sources.flatMap(s =>
        outputs(s).map(o => async () => {
          const source = await encode(root, s, o.width, o.format);
          this.emitFile({ type: 'asset', fileName: `img/${o.name}`, source });
        }),
      );
      await pool(jobs, 2);
      this.info(
        `${jobs.length} image files from ${sources.length} pictures in ${((Date.now() - started) / 1000).toFixed(1)}s`,
      );
    },

    configureServer(server) {
      const prefix = `${base}img/`;
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url ?? '').split('?')[0]!;
        if (!url.startsWith(prefix)) return next();
        const name = decodeURIComponent(url.slice(prefix.length));
        for (const s of sources) {
          const hit = outputs(s).find(o => o.name === name);
          if (!hit) continue;
          const body = await encode(root, s, hit.width, hit.format);
          res.setHeader('Content-Type', FORMATS[hit.format].mime);
          res.setHeader('Cache-Control', 'no-cache');
          res.end(body);
          return;
        }
        next();
      });
    },
  };
}
