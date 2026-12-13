/* The product page's 3D view: the piece's own centre stone (its cut, its colour, its weight) turning in the studio
   light, held in claws of the chosen metal where the piece is set in four claws, loose otherwise. It is the visitor's
   choice to open it, so it loads only then; the photograph stays until the first 3D frame is drawn, then gives way. */
import { app } from '../core/store';
import { selections } from '../core/state';
import { RM, byId } from '../data/catalogue';
import { centreCt } from '../views/piece';
import type { GemView } from '../three/gem-view';
import type { StoneName } from '../three/gems';

let view: GemView | null = null;
let starting = false;

function show(mode: 'photo' | '3d') {
  const stage = document.getElementById('pstage');
  stage
    ?.querySelectorAll<HTMLElement>('[data-view]')
    .forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === mode)));
  if (!stage) return;
  if (mode === 'photo') {
    stage.classList.remove('p3', 'p3s');
    return;
  }
  if (view) {
    stage.classList.add('p3');
    return;
  }
  void start(stage);
}

async function start(stage: HTMLElement) {
  if (starting) return;
  const wrap = document.getElementById('p3d'),
    cv = document.getElementById('pc3d') as HTMLCanvasElement | null;
  const id = location.pathname.split('/').filter(Boolean).pop() ?? '';
  const p = byId(id);
  const ct = p ? centreCt(p) : null;
  if (!wrap || !cv || !p || !ct) return;
  starting = true;
  stage.classList.add('p3s', 'busy');
  wrap.dataset.cut = p.cut;
  /* coloured stones are lit from the front, as they are photographed; a diamond keeps the black cards for contrast */
  const daylight = p.stone === 'diamond' ? 'day' : 'front';
  wrap.dataset.day = daylight;
  wrap.dataset.light = app.light === 'candle' ? 'candle' : daylight;
  /* claws only where the piece really has them (four single claws, or four pairs); collets and halos are not drawn,
     so the centre stone stays in full view, and a stone without claws is shown loose */
  const clawed = /(four|double) claws/i.test(p.setting);
  wrap.dataset.metal = clawed ? selections.pdp.metal : '';
  try {
    const { startGem } = await import('../three/gem-view');
    view = await startGem(cv, wrap, {
      spec: () => ({ ct, col: 0, cla: 1, grade: 3, stone: (p.stone as StoneName) ?? 'diamond' }),
      setting: 'head',
      claws: /double claws/i.test(p.setting) ? 'paired' : 'single',
      fit: true,
      /* nearly face up: coloured stones show their colour best through the table */
      tilt: 1.3,
    });
    if (!view) throw new Error('no 3D');
    await view.shown;
    /* the visitor may have gone back to the photograph meanwhile */
    const want = stage.querySelector('[data-view="3d"]')?.getAttribute('aria-pressed') === 'true';
    stage.classList.remove('p3s', 'busy');
    if (want) stage.classList.add('p3');
    if (!RM) setTimeout(() => view?.startSpin(), 650);
  } catch {
    stage.classList.remove('p3s', 'busy');
    stage.querySelector('.pview')?.remove();
  } finally {
    starting = false;
  }
}

export function setup() {
  document.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-view]');
    if (b) return show(b.dataset.view as 'photo' | '3d');
    /* the page's own metal and light choices: the 3D stone follows them (after the page has handled the click) */
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act="metal"],[data-act="light"]');
    if (a && view) {
      const wrap = document.getElementById('p3d');
      queueMicrotask(() => {
        if (a.dataset.act === 'light')
          view?.setLight(app.light === 'candle' ? 'candle' : wrap?.dataset.day === 'day' ? 'day' : 'front');
        else if (wrap?.dataset.metal) view?.setMetal(selections.pdp.metal as 'yellow' | 'white' | 'rose');
      });
    }
  });
}
