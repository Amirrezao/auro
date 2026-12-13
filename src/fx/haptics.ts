/* Touch feedback: a short buzz when something is chosen, switched or added.
   Phones that have the Vibration API (Android Chrome and Firefox) get a pattern per kind of action.
   iPhones have no such API: a real switch (<input type="checkbox" switch>) gives its own tick when the visitor toggles it, and nothing more is attempted there.
   Feedback only runs after a real tap or key press, never for reduced-motion visitors, and the visitor can turn it off in the menu. */
export type Haptic = 'soft' | 'select' | 'toggle' | 'success';

const PATTERNS: Record<Haptic, number | number[]> = {
  soft: 6,
  select: 10,
  toggle: [8, 30, 14],
  success: [10, 40, 24],
};
const KEY = 'auro.haptics';

/* which action gives which feedback */
const KIND: Record<string, Haptic> = {
  add: 'success',
  bsadd: 'success',
  place: 'success',
  save: 'toggle',
  theme: 'toggle',
  sound: 'toggle',
  light: 'toggle',
  flt: 'select',
  bs: 'select',
  bg: 'select',
  metal: 'select',
  size: 'select',
  gift: 'select',
  bmonth: 'select',
  szpick: 'select',
  sztab: 'select',
  stone: 'select',
  step: 'soft',
  bq: 'soft',
  pq: 'soft',
};

let on = true;
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch (e) {}

export const supported = () => typeof navigator.vibrate === 'function';
export const enabled = () => on;

export function setEnabled(v: boolean) {
  on = v;
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off');
  } catch (e) {}
}

export function tap(kind: Haptic) {
  if (!on || !supported()) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  navigator.vibrate(PATTERNS[kind]);
}

export function setup() {
  document.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act]');
    const kind = b && KIND[b.dataset.act!];
    if (kind) tap(kind);
  });
  document.addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'haptic-sw') {
      setEnabled(t.checked);
      tap('toggle');
    } else if (t.matches('input[type=checkbox], input[type=radio]')) tap('toggle');
    else if (t.matches('select')) tap('select');
  });
}
