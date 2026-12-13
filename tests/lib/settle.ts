import type { Page } from 'playwright-core';

/** Animations off and canvases hidden: only layout, type and colour are compared. */
export const FREEZE = `*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}canvas{visibility:hidden!important}`;

/** Brings a page to a fixed, fully loaded state: lazy pictures decoded, reveal-on-scroll content in place, scrolled back to the top. */
export async function settle(page: Page): Promise<void> {
  await page.addStyleTag({ content: FREEZE });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y);
      await new Promise(r => setTimeout(r, 40));
    }
    /* only pictures that are drawn: a lazy picture inside something hidden (the 3D poster for visitors who ask for
       less motion) is never fetched, and waiting for it would wait for ever */
    await Promise.all([...document.images].map(i => (i.complete || !i.getClientRects().length ? 0 : i.decode().catch(() => 0))));
    await document.fonts.ready;
    scrollTo(0, 0);
  });
  await page.waitForTimeout(300);
}
