import { RM } from '../data/catalogue';
import { initSheen } from './sheen';
import { soundUI } from './sound';
import { gemInit } from '../three/diamond';
import { backBar } from '../ui/back-link';
import { splitText } from './split';

/* 2. colour rooms open like ink, 3. room names rise letter by letter.
   A room opens once, the first time it comes well into view: an IntersectionObserver watches for that,
   so nothing runs while the page scrolls. */
let rvObs: IntersectionObserver | null = null;
function initReveal() {
  const rooms = [...document.querySelectorAll('.room')];
  rooms.forEach(r => {
    const h = r.querySelector<HTMLElement>('h2');
    if (h) splitText(h, 'char');
  });
  /* the statement lights up word by word as it rises through the screen (the dimming itself is CSS, effects/scroll.css) */
  document.querySelectorAll<HTMLElement>('.state p:not(.by)').forEach(p => splitText(p, 'word'));
  rvObs?.disconnect();
  if (RM || !('IntersectionObserver' in window)) {
    rooms.forEach(r => r.classList.add('in'));
    return;
  }
  document.documentElement.classList.add('reveal-on');
  /* The room's own clip-path hides it from an IntersectionObserver (a clipped box has no area), so an empty marker
     just above each room is watched instead. The room opens when its top passes the lower 18% of the screen,
     or as soon as the visitor has jumped past it. */
  rvObs = new IntersectionObserver(
    es =>
      es.forEach(e => {
        if (e.isIntersecting) {
          (e.target.nextElementSibling as Element | null)?.classList.add('in');
          rvObs!.unobserve(e.target);
        }
      }),
    /* the watched area reaches far above the screen, so a jump past a room (a fast fling, a link) still counts */
    { rootMargin: '10000% 0px -18% 0px' },
  );
  rooms
    .filter(r => !r.classList.contains('in'))
    .forEach(r => {
      let m = r.previousElementSibling;
      if (!m?.classList.contains('rv-mark')) {
        m = document.createElement('div');
        m.className = 'rv-mark';
        m.setAttribute('aria-hidden', 'true');
        r.before(m);
      }
      rvObs!.observe(m);
    });
}

let dustFirst = true;
const idle = (f: () => void) =>
  'requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 700 }) : setTimeout(f, 120);
export function dust() {
  backBar();
  initReveal();
  soundUI();
  const heavy = () => {
    initSheen();
    gemInit();
  };
  if (dustFirst) {
    dustFirst = false;
    idle(heavy);
  } else requestAnimationFrame(() => requestAnimationFrame(heavy));
}

export function setup() {}
