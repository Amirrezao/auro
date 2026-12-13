/* Writes every page of the site from src/site/routes.ts instead of keeping hand-made HTML files.
   Build: each route becomes an HTML entry whose content is rendered here, then Vite bundles it as usual.
   Dev: the server renders the page for each request, so edits to data or views show on reload.
   Also writes sitemap.xml from the same list. */
import { resolve } from 'node:path';
import {
  createServerModuleRunner,
  runnerImport,
  type Plugin,
  type ResolvedConfig,
  type UserConfig,
} from 'vite';
import type * as PageModule from '../src/site/page.ts';

type Pages = typeof PageModule;
const ENTRY = '/src/site/page.ts';

/** Loads the page module on its own, with the same base path as the site, outside any browser. */
async function loadPages(root: string, base: string): Promise<Pages> {
  const { module } = await runnerImport<Pages>(resolve(root, '.' + ENTRY), {
    root,
    base,
    configFile: false,
    logLevel: 'error',
  });
  return module;
}

function sitemap(pages: Pages) {
  const urls = pages.ROUTES.filter(r => !r.noindex).map(
    r => `  <url><loc>${pages.SITE_URL}${r.path}</loc></url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function sitePages(): Plugin {
  let root = process.cwd();
  let pages: Pages | null = null;
  /** Absolute entry path -> output file, for the build. */
  const entries = new Map<string, string>();

  return {
    name: 'auro:pages',

    async config(user: UserConfig, env) {
      root = resolve(user.root ?? process.cwd());
      if (env.command !== 'build') return;
      pages = await loadPages(root, user.base ?? '/');
      const input: Record<string, string> = {};
      for (const r of pages.ROUTES) {
        const id = resolve(root, r.file);
        entries.set(id, r.file);
        input[r.file.replace(/\.html$/, '')] = id;
      }
      return { build: { rolldownOptions: { input } } };
    },

    configResolved(c: ResolvedConfig) {
      root = c.root;
    },

    resolveId(id) {
      const abs = id.startsWith(root) ? id : resolve(root, '.' + id);
      return entries.has(abs) ? abs : null;
    },

    load(id) {
      const file = entries.get(id);
      if (!file || !pages) return null;
      return pages.renderRoute(pages.routeByFile(file)!);
    },

    generateBundle() {
      if (pages) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(pages) });
    },

    configureServer(server) {
      const runner = createServerModuleRunner(server.environments.ssr, { hmr: false });
      const base = server.config.base;
      // before Vite's own HTML handling, which would look for files on disk
      server.middlewares.use(async (req, res, next) => {
        try {
          const url = (req.url ?? '/').split('?')[0];
          if (!url.startsWith(base)) return next();
          let file = url.slice(base.length);
          if (file === 'sitemap.xml') {
            const m = (await runner.import(ENTRY)) as Pages;
            res.setHeader('content-type', 'application/xml').end(sitemap(m));
            return;
          }
          if (file === '' || file.endsWith('/')) file += 'index.html';
          if (!file.endsWith('.html')) return next();
          // a fresh copy each time, so changes to data and views show on reload
          runner.evaluatedModules.clear();
          const m = (await runner.import(ENTRY)) as Pages;
          const route = m.routeByFile(file);
          const html = await server.transformIndexHtml(
            req.originalUrl ?? url,
            m.renderRoute(route ?? m.routeByFile('404.html')!),
          );
          res.statusCode = route ? 200 : 404;
          res.setHeader('content-type', 'text/html; charset=utf-8').end(html);
        } catch (e) {
          next(e);
        }
      });
    },
  };
}
