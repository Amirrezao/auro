import { RM } from '../data/catalogue';
import { ovKind } from '../ui/overlay';

export function setup() {
  /* ===== 9. page transitions + smooth wheel scroll ===== */
  (function () {
    if (RM || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    let target = scrollY,
      cur = scrollY,
      raf = 0;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const inner = (el: EventTarget | null) =>
      !!(el as Element | null)?.closest?.('#ov,[data-own-scroll],textarea,select');
    function step() {
      cur += (target - cur) * 0.12;
      if (Math.abs(target - cur) < 0.6) {
        cur = target;
        scrollTo({ top: cur, behavior: 'instant' });
        raf = 0;
        return;
      }
      scrollTo({ top: cur, behavior: 'instant' });
      raf = requestAnimationFrame(step);
    }
    addEventListener(
      'wheel',
      e => {
        if (e.ctrlKey || ovKind || document.documentElement.classList.contains('intro-on') || inner(e.target))
          return;
        e.preventDefault();
        if (!raf) {
          cur = scrollY;
          target = scrollY;
        }
        const d = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
        target = Math.max(0, Math.min(max(), target + d));
        if (!raf) raf = requestAnimationFrame(step);
      },
      { passive: false },
    );
    addEventListener(
      'scroll',
      () => {
        if (!raf) target = cur = scrollY;
      },
      { passive: true },
    );
    addEventListener('hashchange', () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
  })();
}
