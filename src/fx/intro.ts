import { whenShown } from '../core/prerender';
import { RM } from '../data/catalogue';

export function setup() {
  /* ===== 8. opening moment: the home page only, once per visit (the other pages are written without it) ===== */
  (function () {
    const el = document.getElementById('intro');
    if (!el) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem('auro-intro') === '1';
    } catch (e) {}
    if (seen || RM || /[?&]nointro/.test(location.search)) {
      el.remove();
      return;
    }
    /* the opening moment belongs to the visitor's arrival, not to a page drawn in the background */
    whenShown(() => {
      try {
        sessionStorage.setItem('auro-intro', '1');
      } catch (e) {}
      document.documentElement.classList.add('intro-on');
      const done = () => {
        if (!el.isConnected) return;
        el.classList.add('out');
        document.documentElement.classList.remove('intro-on');
        setTimeout(() => el.remove(), 1000);
      };
      /* the first touch lifts the curtain at once, rather than waiting for the finger to come up */
      el.addEventListener('pointerdown', done);
      addEventListener('keydown', done, { once: true });
      setTimeout(done, 2900);
    });
  })();

  /* keep the loupe away from the lighting switch */
  addEventListener(
    'pointermove',
    e => {
      if ((e.target as Element).closest?.<HTMLElement>('.lightsw')) {
        const l = document.querySelector<HTMLElement>('#pstage .loupe');
        if (l) l.hidden = true;
        e.stopPropagation();
      }
    },
    true,
  );
}
