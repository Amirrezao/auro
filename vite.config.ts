import { defineConfig } from 'vite';
import { csp } from './build/csp.ts';
import { images } from './build/images.ts';
import { sitePages } from './build/pages.ts';
import { serviceWorker } from './build/sw.ts';

export default defineConfig({
  base: '/auro/',
  plugins: [images(), sitePages(), serviceWorker(), csp()],
  /* the 3D stone's helper worker loads later, like the stone itself: named lazy-* for the budget */
  worker: { format: 'es', rolldownOptions: { output: { entryFileNames: 'assets/lazy-[name]-[hash].js' } } },
  build: {
    target: 'baseline-widely-available',
    /* three.js is one large part fetched only by the 3D stone; the budget check holds it to its own limit */
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        /* the service worker keeps a fixed name and sits at the site root, so its scope covers every page */
        entryFileNames: chunk => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
        /* every part besides the main script is fetched on demand: the 3D stone, AR, and three.js, which those two
           share in a part of its own. All of them are named lazy-*, so the budget holds them to their own limit */
        chunkFileNames: chunk => (chunk.name === 'main' ? 'assets/[name]-[hash].js' : 'assets/lazy-[name]-[hash].js'),
      },
    },
  },
});
