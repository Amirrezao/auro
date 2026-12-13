/* Compares two screenshot folders pixel by pixel.
   Usage: node tests/visual/diff.ts <before> <after> [allowed percent] */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const [before, after, limit = '0'] = process.argv.slice(2);
if (!before || !after) throw new Error('usage: diff.ts <before> <after> [percent]');
const dir = (n: string) => new URL(`../baseline/shots/${n}/`, import.meta.url);
const outDir = new URL(`../baseline/shots/diff-${before}-${after}/`, import.meta.url);
await mkdir(outDir, { recursive: true });

let bad = 0;
const files = (await readdir(dir(before))).filter(f => f.endsWith('.png'));
for (const f of files) {
  const a = PNG.sync.read(await readFile(new URL(f, dir(before))));
  const b = PNG.sync.read(await readFile(new URL(f, dir(after))).catch(() => Buffer.alloc(0)) as Buffer);
  if (a.width !== b.width || a.height !== b.height) {
    bad++;
    console.log('SIZE', f, `${a.width}x${a.height} -> ${b.width}x${b.height}`);
    continue;
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  const pct = (n / (a.width * a.height)) * 100;
  if (pct > Number(limit)) {
    bad++;
    console.log('DIFF', f, n, 'pixels', pct.toFixed(3) + '%');
    await writeFile(new URL(f, outDir).pathname, PNG.sync.write(diff));
  }
}
console.log(files.length, 'compared,', bad, 'different');
process.exitCode = bad ? 1 : 0;
