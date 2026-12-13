/* Builds the service worker (src/sw/sw.ts) as /sw.js and gives it the list of files to store and a version.
   The version changes whenever any stored file changes, so old caches are cleared on the next visit. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const ENTRY = 'src/sw/sw.ts';
export const SW_NAME = 'sw';

export function serviceWorker(): Plugin {
  let root = process.cwd();
  return {
    name: 'auro:service-worker',
    apply: 'build',
    enforce: 'post',
    config(user) {
      root = resolve(user.root ?? process.cwd());
      return { build: { rolldownOptions: { input: { [SW_NAME]: resolve(root, ENTRY) } } } };
    },
    generateBundle(_options, bundle) {
      const files: string[] = [];
      const hash = createHash('sha1');
      /* every page loads the same script and stylesheet, so what the offline page links to is what all pages need */
      const offline = bundle['offline/index.html'];
      if (!offline || offline.type !== 'asset')
        throw new Error('the offline page is missing from the bundle');
      const html = String(offline.source);
      hash.update(html);
      for (const m of html.matchAll(/(?:src|href)="([^"]+\/assets\/[^"]+\.(?:js|css))"/g)) {
        const file = m[1].slice(m[1].indexOf('assets/'));
        const item = bundle[file];
        if (!item) continue;
        files.push(file);
        hash.update(file);
        hash.update(item.type === 'chunk' ? item.code : String(item.source));
      }
      files.push('offline/');
      /* fonts are copied from public/ after this step, so they are listed from the folder */
      const fonts = resolve(root, 'public/fonts');
      for (const f of readdirSync(fonts).sort()) {
        if (!f.endsWith('.woff2')) continue;
        files.push('fonts/' + f);
        hash.update(readFileSync(resolve(fonts, f)));
      }
      const worker = Object.values(bundle).find(b => b.type === 'chunk' && b.isEntry && b.name === SW_NAME);
      if (!worker || worker.type !== 'chunk') throw new Error('service worker entry missing from the bundle');
      if (/^\s*(import|export)\s/m.test(worker.code))
        throw new Error('the service worker must be one file with no imports or exports');
      const version = hash.digest('hex').slice(0, 10);
      worker.code = `const __PRECACHE__=${JSON.stringify(files)};const __VERSION__=${JSON.stringify(version)};\n${worker.code}`;
    },
  };
}
