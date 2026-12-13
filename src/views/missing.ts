import { L0, gem } from '../art/gem';

/* ---------- 404 ---------- */
export function vMissing() {
  return `<section class="missing"><div class="wrap"><div><p class="m404">404</p><h1>This page has slipped out of its setting</h1><p>We could not find that page. The link may be old or mistyped.</p>
    <p class="actions"><a class="cta" href="#home">Go to the home page</a><a class="u" href="#collection">Explore the collection</a></p></div>
    <div class="mgem2" data-lit><svg viewBox="0 0 400 400" role="img" aria-label="A loose diamond">${gem('pear', 'diamond', 200, 200, 150, L0)}</svg></div></div></section>`;
}
