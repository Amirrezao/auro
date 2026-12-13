import { main, render } from '../core/render';
import { app } from '../core/store';
import { RM } from '../data/catalogue';
import { INVOKERS, closeOv, openOv } from '../ui/overlay';
import { drawerHTML } from '../ui/overlay-views';

export function goRoom() {
  const h = location.hash.slice(1);
  if (!h.startsWith('room-')) return false;
  let fresh = false;
  if (!document.getElementById(h)) {
    closeOv(true);
    render();
    fresh = true;
  }
  const el = document.getElementById(h);
  if (!el) return false;
  closeOv(true);
  const jump = () => el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
  if (!fresh) {
    jump();
    return true;
  }
  /* a freshly drawn home page: let the photos above the room settle first, so the scroll lands on the room */
  const wait = [...main.querySelectorAll('img')].filter(
    i => !i.complete && el.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_PRECEDING,
  );
  if (!wait.length) {
    jump();
    return true;
  }
  Promise.race([
    Promise.all(
      wait.map(
        i =>
          new Promise(r => {
            i.addEventListener('load', r, { once: true });
            i.addEventListener('error', r, { once: true });
          }),
      ),
    ),
    new Promise(r => setTimeout(r, 1500)),
  ]).then(jump);
  return true;
}

/* true when the browser runs the scroll stories in CSS and the visitor has not asked for less motion */
export const CSS_STORY = CSS.supports('animation-timeline', 'view()') && !RM;

/* rough to ring, script version: direction-aware transitions for browsers without scroll-driven animations */
let jScroll: (() => void) | null = null;
export function initJourney() {
  if (app.jObs) {
    app.jObs.disconnect();
    app.jObs = null;
  }
  if (jScroll) {
    removeEventListener('scroll', jScroll);
    jScroll = null;
  }
  const st = document.getElementById('jstage');
  if (!st) return;
  /* where CSS drives the journey from the scroll position, no script is needed (see effects/scroll.css) */
  if (CSS_STORY) return;
  const steps = [...document.querySelectorAll<HTMLElement>('.jstep')],
    layers = [...st.querySelectorAll<HTMLElement>('.jlayer')];
  const set = (i: number) => {
    st.dataset.step = String(i);
    steps.forEach(x => x.classList.toggle('on', +x.dataset.i! === i));
    layers.forEach((l, k) => (l.dataset.pos = k < i ? 'past' : k === i ? 'on' : 'next'));
    const n = document.getElementById('jnow');
    if (n) n.textContent = '0' + (i + 1);
  };
  set(0);
  let cur = 0,
    raf = 0;
  /* pick the step whose middle is nearest the reading line, on every scroll, in both directions */
  const pick = () => {
    raf = 0;
    const line = innerHeight * (matchMedia('(max-width:1100px)').matches ? 0.66 : 0.5);
    let best = 0,
      bd = 1e9;
    steps.forEach((x, k) => {
      const r = x.getBoundingClientRect(),
        d = Math.abs(r.top + r.height / 2 - line);
      if (d < bd) {
        bd = d;
        best = k;
      }
    });
    if (best !== cur) {
      cur = best;
      set(best);
    }
  };
  jScroll = () => {
    if (!raf) raf = requestAnimationFrame(pick);
  };
  addEventListener('scroll', jScroll, { passive: true });
  pick();
}

export function setup() {
  /* ---------- gallery-only behaviour ---------- */
  document.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act="bagopen"]');
    if (b && !INVOKERS) openOv('drawer', drawerHTML(), 'Your bag');
  });
  if (!CSS_STORY)
    addEventListener(
      'scroll',
      () => document.getElementById('top')!.classList.toggle('scrolled', scrollY > 10),
      { passive: true },
    );
}
