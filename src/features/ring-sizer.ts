import { curKey } from '../core/links';
import { selections } from '../core/state';
import { RINGTAB, byId } from '../data/catalogue';
import { closeOv } from '../ui/overlay';

/* ===== 7. ring size finder ===== */
let szPPM = (() => {
    try {
      return +localStorage.getItem('auro-ppm')! || 0;
    } catch (e) {
      return 0;
    }
  })(),
  szD = 17.3,
  szStep = 0;
/** The ring size whose inside diameter (mm) is closest to d. */
const szNear = (d: number) => RINGTAB.reduce((a, r) => (Math.abs(+r[3] - d) < Math.abs(+a[3] - d) ? r : a));
export function szMeasure() {
  szStep = szPPM ? 2 : 1;
  const ppm = szPPM || (innerWidth < 600 ? 6.1 : 3.78);
  return `<div class="szwrap"><div class="szstep" data-s="1"${szStep === 1 ? '' : ' hidden'}>
    <p class="szlead"><b>Step 1 of 2.</b> Screens differ in size, so first we match yours. Hold any bank card flat against the screen and move the slider until the outline is exactly as wide as the card.</p>
    <div class="szstage"><div class="szcard" style="--ppm:${ppm}"><span class="chip"></span><span class="cn">Any bank card</span></div></div>
    <label class="szrange"><span>Card width</span><input type="range" id="szppm" min="2.6" max="8" step=".01" value="${ppm}" aria-label="Card outline width"></label>
    <button class="cta" data-act="sznext">The outline matches my card</button></div>
  <div class="szstep" data-s="2"${szStep === 2 ? '' : ' hidden'}>
    <p class="szlead"><b>Step 2 of 2.</b> Lay a ring that fits the right finger on the circle. Move the slider until the circle just fills the inside of the band.</p>
    <div class="szstage"><div class="szring" style="--ppm:${ppm};--d:${szD}"><i></i></div><div class="szread" aria-live="polite">${szReadout(szD)}</div></div>
    <label class="szrange"><span>Inside diameter</span><input type="range" id="szd" min="14.8" max="19.4" step=".05" value="${szD}" aria-label="Inside diameter of your ring"></label>
    <div class="szbtns">${route0() === 'piece' && byId(selections.pdp.id)?.type === 'ring' ? `<button class="cta" data-act="szpick">Choose size ${szNear(szD)[0]}</button>` : ''}<button class="lb" data-act="szback">Match my card again</button></div></div></div>`;
}
const route0 = () => curKey().split('-')[0];
function szReadout(d: number) {
  const r = szNear(d);
  return `<p class="szbig">${r[0]}<small>UK size</small></p><dl><div><dt>EU</dt><dd>${r[1]}</dd></div><div><dt>US</dt><dd>${r[2]}</dd></div><div><dt>Inside</dt><dd>${(+d).toFixed(1)} mm</dd></div></dl>`;
}

export function setup() {
  document.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'szppm') {
      const c = document.querySelector<HTMLElement>('.szcard');
      if (c) c.style.setProperty('--ppm', t.value);
    }
    if (t.id === 'szd') {
      szD = +t.value;
      const r = document.querySelector<HTMLElement>('.szring');
      if (r) r.style.setProperty('--d', String(szD));
      const o = document.querySelector('.szread');
      if (o) o.innerHTML = szReadout(szD);
      const p = document.querySelector('[data-act="szpick"]');
      if (p) p.textContent = 'Choose size ' + szNear(szD)[0];
    }
  });
  /* The two ways to find a size are tabs: one tab stop, arrow keys, Home and End move between them (ARIA tabs pattern). */
  const pickTab = (b: HTMLElement) => {
    document.querySelectorAll<HTMLElement>('.sztabs [role=tab]').forEach(c => {
      const on = c === b;
      c.setAttribute('aria-selected', String(on));
      c.tabIndex = on ? 0 : -1;
    });
    document
      .querySelectorAll<HTMLElement>('.szpane')
      .forEach(p => (p.hidden = p.dataset.pane !== b.dataset.v));
  };
  document.addEventListener('keydown', e => {
    const t = e.target as HTMLElement;
    if (!t.matches?.('.sztabs [role=tab]')) return;
    const tabs = [...document.querySelectorAll<HTMLElement>('.sztabs [role=tab]')];
    const i = tabs.indexOf(t);
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    const next = tabs[(n + tabs.length) % tabs.length]!;
    pickTab(next);
    next.focus();
  });
  document.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act^="sz"]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'sztab') {
      pickTab(b);
    }
    if (a === 'sznext') {
      szPPM = +(document.getElementById('szppm') as HTMLInputElement).value;
      try {
        localStorage.setItem('auro-ppm', String(szPPM));
      } catch (_) {}
      document.querySelector<HTMLElement>('.szring')!.style.setProperty('--ppm', String(szPPM));
      document.querySelector<HTMLElement>('[data-s="1"]')!.hidden = true;
      document.querySelector<HTMLElement>('[data-s="2"]')!.hidden = false;
      document.getElementById('szd')!.focus();
    }
    if (a === 'szback') {
      document.querySelector<HTMLElement>('[data-s="2"]')!.hidden = true;
      document.querySelector<HTMLElement>('[data-s="1"]')!.hidden = false;
      document.getElementById('szppm')!.focus();
    }
    if (a === 'szpick') {
      const v = szNear(szD)[0];
      closeOv();
      const s = document.querySelector<HTMLElement>(`[data-opts="pdp"] .size[data-v="${v}"]`);
      if (s) {
        s.click();
        s.focus();
      }
    }
  });
}
