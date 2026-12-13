/* Adds a Content-Security-Policy and a Referrer-Policy to every built page as <meta> tags, because GitHub Pages cannot send
   response headers. The few scripts written into the page itself (language, page transitions, speculation rules) are allowed
   by their SHA-256 hash, worked out here from the final HTML, so no inline script can run unless it is one of these.
   A meta policy cannot set frame-ancestors or report violations; those need a server header. Build only. */
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

const hash = (s: string) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;

export function csp(): Plugin {
  return {
    name: 'auro:csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = new Set<string>();
        for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
          if (/application\/ld\+json/.test(m[1]!)) continue; /* data, never run */
          hashes.add(hash(m[2]!));
        }
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${[...hashes].join(' ')}`,
          /* style attributes carry per-item values (a stone's hue, a position), so inline styles stay allowed */
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self'",
          "connect-src 'self' blob:",
          "worker-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ');
        const tags = `<meta http-equiv="Content-Security-Policy" content="${policy}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`;
        return html.replace(/(<meta charset="utf-8">)/, `$1\n${tags}`);
      },
    },
  };
}
