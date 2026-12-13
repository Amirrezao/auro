import { c4 } from '../core/state';
import { RM } from '../data/catalogue';
import type { CutName } from './cuts';
import type { LightName } from './studio';
import type { MetalName } from './metals';

/* ===== 11. 3D diamond =====
   The drawing (an SVG poster) is on the page from the start. The 3D stone, with three.js, is fetched only when the
   stone is about to scroll into view, and only for visitors who have not asked for less motion. If the 3D view cannot
   start, the poster simply stays. */
export function gemInit() {
  const cv = document.getElementById('gem3d') as HTMLCanvasElement | null;
  const wrap = document.getElementById('gemwrap');
  if (!cv || !wrap || cv.dataset.on || RM) return;
  cv.dataset.on = '1';
  /* the poster shows the default stone; once a slider moves, the drawing (which follows the sliders) is truer */
  const toArt = () => {
    if (!wrap.classList.contains('g3')) wrap.classList.add('art');
  };
  document.addEventListener('input', e => (e.target as HTMLElement).dataset?.c4 && toArt());
  const io = new IntersectionObserver(
    async es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      try {
        const { startGem } = await import('./gem-view');
        /* laid out but unseen while it starts, so the first frame has its real size */
        wrap.classList.add('g3s');
        const v = await startGem(cv, wrap);
        if (!v) {
          wrap.classList.remove('g3s');
          wrap.classList.add('art');
          return;
        }
        /* the first frame is drawn at the poster's angle: fade across, then let the stone turn */
        await v.shown;
        wrap.classList.add('g3');
        wrap.classList.remove('g3s');
        setTimeout(() => v.startSpin(), 650);
        v.canvas.dataset.on = '1';
        v.canvas.dataset.gpu = v.backend === 'webgpu' ? (v.hdr ? 'hdr' : 'webgpu') : 'webgl2';
        /* the shape and light choices only mean something once the 3D stone is there */
        v.canvas.dataset.spectral = String(v.spectral);
        /* AR Quick Look: only where Safari can open it. The ring is built at the moment of asking, from the choices */
        if (document.createElement('a').relList.supports('ar')) {
          const line = document.getElementById('c4-arline'),
            btn = document.getElementById('c4-ar');
          if (line && btn) {
            line.hidden = false;
            btn.addEventListener('click', async () => {
              btn.setAttribute('aria-busy', 'true');
              try {
                const { openAR } = await import('./ar');
                const poster = document.querySelector<HTMLImageElement>('#gemposter img');
                await openAR(
                  {
                    cut: (wrap.dataset.cut as CutName) || 'round',
                    ct: c4.ct,
                    grade: c4.cut,
                    metal: (wrap.dataset.metal as MetalName) || 'white',
                  },
                  poster?.currentSrc || poster?.src || '',
                );
              } finally {
                btn.removeAttribute('aria-busy');
              }
            });
          }
        }
        for (const id of ['c4-shape', 'c4-light', 'c4-metal']) {
          const pick = document.getElementById(id);
          if (!pick) continue;
          pick.hidden = false;
          pick.addEventListener('change', e => {
            const t = e.target as HTMLInputElement;
            if (t.name === 'gshape') v.setCut(t.value as CutName);
            if (t.name === 'glight') v.setLight(t.value as LightName);
            if (t.name === 'gmetal') v.setMetal(t.value as MetalName | '');
          });
        }
      } catch (e) {
        console.warn('3D view unavailable', e);
        wrap.classList.remove('g3s');
        wrap.classList.add('art');
      }
    },
    { rootMargin: '400px 0px' },
  );
  io.observe(wrap);
}

export function setup() {
  document.addEventListener('input', e => {
    if ((e.target as HTMLElement).dataset?.c4) {
      const mm = document.getElementById('gemmm');
      if (mm) mm.textContent = (6.5 * Math.cbrt(c4.ct)).toFixed(1) + ' mm across';
    }
  });
}
