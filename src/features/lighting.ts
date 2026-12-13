import { app } from '../core/store';
import { chime, snd } from '../fx/sound';

/* ===== 6. lighting: daylight / candlelight ===== */
export function setup() {
  document.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act="light"]');
    if (!b) return;
    app.light = b.dataset.v as 'day' | 'candle';
    const st = document.getElementById('pstage');
    if (st) st.classList.toggle('candle', app.light === 'candle');
    b.parentNode!.querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', String(c === b)));
    if (snd) chime(app.light === 'candle' ? 0.94 : 1.4);
  });
}
