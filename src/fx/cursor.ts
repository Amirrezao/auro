import { RM } from '../data/catalogue';

/* Pointer feel, in two halves.
   Mouse (hover and fine pointer only): a round label that follows the pointer over pictures, and a small magnetic pull
   on buttons: the button leans a few pixels toward the pointer and settles back with a spring when it leaves.
   The native cursor is never hidden, so the visitor's own pointer size and contrast settings still apply.
   Touch: nothing follows a finger. Pressing a control gives a short, springy press, drawn in CSS (effects/touch.css). */

/* things that lean toward the pointer; wide buttons and form fields stay put */
const MAGNET = '.cta:not(.wide),.tbtn,.ico';
const PULL = 0.22; /* share of the distance to the centre the button follows */
const MAX = 7; /* never more than this many pixels, so the button never slips away from the pointer */

const LABELS: [string, string][] = [
  ['#gem3d', 'Turn'],
  ['.card a.frame,.room .pic,.jcard a,a.jcard', 'View'],
  ['.stone6', 'Explore'],
  ['.tile', 'Open'],
];

function pointerFeel() {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  const c = document.createElement('div');
  c.id = 'curs';
  c.setAttribute('aria-hidden', 'true');
  c.innerHTML = '<span></span>';
  document.body.appendChild(c);
  const lbl = c.firstChild as HTMLElement;
  let x = 0,
    y = 0,
    cx = 0,
    cy = 0,
    raf = 0;
  const tick = () => {
    cx += (x - cx) * (RM ? 1 : 0.3);
    cy += (y - cy) * (RM ? 1 : 0.3);
    c.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(tick) : 0;
  };

  /* magnet: the element under the pointer, and the offset it already has, so its centre can be found without the lean */
  let mag: HTMLElement | null = null;
  let ox = 0,
    oy = 0;
  const release = () => {
    if (!mag) return;
    mag.style.removeProperty('--mx');
    mag.style.removeProperty('--my');
    mag.classList.remove('pulled');
    mag = null;
    ox = oy = 0;
  };
  const lean = () => {
    if (!mag) return;
    const r = mag.getBoundingClientRect();
    const mx = r.left - ox + r.width / 2;
    const my = r.top - oy + r.height / 2;
    const clamp = (v: number) => Math.max(-MAX, Math.min(MAX, v));
    ox = clamp((x - mx) * PULL);
    oy = clamp((y - my) * PULL);
    mag.style.setProperty('--mx', `${ox.toFixed(1)}px`);
    mag.style.setProperty('--my', `${oy.toFixed(1)}px`);
  };

  let tgt: Element | null = null,
    pend = 0;
  const proc = () => {
    pend = 0;
    let text = '';
    const t = tgt;
    if (t && t.closest)
      for (const [s, l] of LABELS) {
        if (t.closest(s)) {
          text = l;
          break;
        }
      }
    if (text) {
      if (!c.classList.contains('on')) {
        cx = x;
        cy = y;
      }
      if (lbl.textContent !== text) lbl.textContent = text;
      c.classList.add('on');
    } else if (c.classList.contains('on')) c.classList.remove('on');

    if (!RM) {
      const m = (t?.closest?.(MAGNET) as HTMLElement | null) ?? null;
      const ok = m && !(m as HTMLButtonElement).disabled && m.getAttribute('aria-disabled') !== 'true';
      if (m !== mag) {
        release();
        if (ok) {
          mag = m;
          mag!.classList.add('pulled');
        }
      }
      lean();
    }
    if (!raf) raf = requestAnimationFrame(tick);
  };
  addEventListener(
    'pointermove',
    e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      tgt = e.target as Element | null;
      if (!pend) pend = requestAnimationFrame(proc);
    },
    { passive: true },
  );
  /* a press makes the label a little smaller, as if it were pushed in */
  addEventListener('pointerdown', e => e.pointerType === 'mouse' && c.classList.add('down'), {
    passive: true,
  });
  addEventListener('pointerup', () => c.classList.remove('down'), { passive: true });
  addEventListener('pointercancel', () => c.classList.remove('down'), { passive: true });
  document.addEventListener('mouseout', e => {
    if (!e.relatedTarget) {
      c.classList.remove('on', 'down');
      release();
    }
  });
  /* a dialog opening or a page leaving must not leave a button leaning */
  addEventListener('blur', release);
  addEventListener('pagehide', release);
}

/* A phone has no hover, so a press has to show itself. Browsers draw :active on touch only for pages that have a touch
   listener (iOS Safari is the known case), and an empty passive one is enough. */
function touchFeel() {
  if (!matchMedia('(hover:none) and (pointer:coarse)').matches) return;
  document.addEventListener('touchstart', () => {}, { passive: true });
}

export function setup() {
  pointerFeel();
  touchFeel();
}
