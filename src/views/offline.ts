/* ---------- offline ---------- */
/** Shown by the service worker when a page is asked for with no connection and has not been visited before. */
export function vOffline() {
  return `<section class="offline"><div class="wrap"><div><p class="m404" aria-hidden="true">Offline</p><h1>You are offline for now</h1>
    <p>This page has not been opened on this device yet, so there is nothing to show. Pages you have already visited are still here.</p>
    <div id="cached" class="cached" hidden><h2>Pages on this device</h2><ul></ul></div>
    <p class="actions"><button class="cta" type="button" data-act="reload">Try again</button><a class="u" href="#home">Go to the home page</a></p></div></div></section>`;
}
