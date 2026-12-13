/* The bespoke studio's 3D view: the design itself, built in code as it is chosen. A ring is the four-claw solitaire
   the workshop makes, on its band; a pendant or a drop shows the stone in its claws; the halo adds twenty small
   diamonds round it. The page redraws its controls on every choice, so the 3D view is kept aside and put back into
   each new drawing, and it follows the design (cut, stone, weight, metal) without starting again.
   It opens by itself where a fine pointer suggests a computer and the visitor has not asked for less motion or less
   data; elsewhere it waits for the visitor to choose it. */
import { curKey } from '../core/links';
import { rerender } from '../core/render';
import { bespokeDesign, bsUI } from '../core/state';
import { RM } from '../data/catalogue';
import type { GemView, Options } from '../three/gem-view';
import type { StoneName } from '../three/gems';

let view: GemView | null = null;
let wrap: HTMLElement | null = null;
let starting = false;
let failed = false;
/* what the view was last told, so it is told only of changes */
const told = { cut: '', metal: '', light: '' };

const opts: Options = {
  spec: () => ({ ct: bespokeDesign.ct, col: 0, cla: 1, grade: 3, stone: bespokeDesign.stone as StoneName }),
  get setting() {
    return bespokeDesign.type === 'ring' ? 'ring' : 'head';
  },
  /* framed to the design: the whole ring with its band (so a heavier stone shows its size against it), or the stone
     in its claws filling the frame */
  fit: true,
  get halo() {
    return bespokeDesign.halo;
  },
  tilt: bespokeDesign.type === 'ring' ? 1.05 : 1.3,
};

/* coloured stones are lit from the front, a diamond keeps the black cards for contrast */
const lightFor = () => (bespokeDesign.stone === 'diamond' ? 'day' : 'front');

function follow() {
  if (!view) return;
  if (told.cut !== bespokeDesign.cut)
    view.setCut((told.cut = bespokeDesign.cut) as Parameters<GemView['setCut']>[0]);
  if (told.metal !== bespokeDesign.metal)
    view.setMetal((told.metal = bespokeDesign.metal) as 'yellow' | 'white' | 'rose');
  const l = lightFor();
  if (told.light !== l) view.setLight((told.light = l));
}

/** the page was drawn again: put the kept 3D view in place of the new empty one */
function restore() {
  if (curKey() !== 'bespoke' || !wrap) return;
  const fresh = document.getElementById('bs3d');
  if (fresh && fresh !== wrap) fresh.replaceWith(wrap);
  follow();
}

function choose(mode: 'drawing' | '3d') {
  if (failed && mode === '3d') return;
  bsUI.mode = mode;
  if (mode === '3d' && !view) void start();
  else rerender();
}

async function start() {
  if (starting) return;
  const w = document.getElementById('bs3d'),
    cv = document.getElementById('bsc3d') as HTMLCanvasElement | null;
  if (!w || !cv) return;
  starting = true;
  wrap = w;
  bsUI.busy = true;
  rerender();
  w.dataset.cut = told.cut = bespokeDesign.cut;
  w.dataset.metal = told.metal = bespokeDesign.metal;
  w.dataset.light = told.light = lightFor();
  opts.tilt = bespokeDesign.type === 'ring' ? 1.05 : 1.3;
  try {
    const { startGem } = await import('../three/gem-view');
    view = await startGem(cv, w, opts);
    if (!view) throw new Error('no 3D');
    await view.shown;
    bsUI.busy = false;
    rerender();
    follow();
    if (!RM) setTimeout(() => view?.startSpin(), 650);
  } catch {
    /* no 3D on this device: the drawing stays, and the switch goes */
    failed = true;
    bsUI.busy = false;
    bsUI.mode = 'drawing';
    rerender();
    document.querySelector('.bsview')?.remove();
  } finally {
    starting = false;
  }
}

export function setup() {
  document.addEventListener('auro:drawn', () => {
    restore();
    if (failed) document.querySelector('.bsview')?.remove();
  });
  document.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-bsview]');
    if (b) choose(b.dataset.bsview as 'drawing' | '3d');
  });
  if (curKey() !== 'bespoke') return;
  const computer = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (computer && !RM && !saveData && !/[?&]drawing/.test(location.search)) {
    /* after the page has settled, so the drawing is the first thing seen and the page answers at once */
    const go = () => choose('3d');
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2500 });
    else setTimeout(go, 1200);
  }
}
