/* The checkout forms: each field is checked as soon as it is left (not only at the end), the message says what is wrong,
   card numbers and expiry dates are written as on the card, and a summary names every field that needs attention and
   takes focus to the first. Card details are never kept: only the last four digits are shown again on the review. */
import { route } from '../core/render';
import { keep } from '../core/state';
import { app } from '../core/store';
import type { Field } from '../data/pay-rules';
import { formatCard, formatExp, mask, problem } from '../data/pay-rules';

const KEYS: Record<number, Field[]> = {
  1: ['name', 'email', 'addr', 'city', 'post', 'country'],
  2: ['cname', 'cnum', 'cexp', 'ccvc'],
};
const input = (k: string) => document.getElementById('f-' + k) as HTMLInputElement | null;
const label = (k: string) => document.querySelector(`label[for="f-${k}"]`)?.textContent ?? k;

function show(k: Field) {
  const el = input(k);
  if (!el) return null;
  const msg = problem(k, el.value, { country: input('country')?.value });
  const er = document.getElementById('e-' + k)!;
  el.setAttribute('aria-invalid', String(!!msg));
  if (msg) el.setAttribute('aria-describedby', 'e-' + k);
  else el.removeAttribute('aria-describedby');
  er.hidden = !msg;
  er.textContent = msg ?? '';
  return msg;
}
function summary(bad: Field[]) {
  let box = document.getElementById('co-errs');
  if (!box) {
    box = document.createElement('div');
    box.id = 'co-errs';
    box.className = 'errsum';
    box.setAttribute('role', 'alert');
    document.getElementById('coform')!.prepend(box);
  }
  box.hidden = !bad.length;
  box.innerHTML = bad.length
    ? `<p><b>${bad.length === 1 ? 'One field needs' : bad.length + ' fields need'} your attention</b></p><ul>${bad.map(k => `<li><a href="#f-${k}" data-fix="${k}">${label(k)}</a></li>`).join('')}</ul>`
    : '';
}

/** Moves on to the next step if every field is right; otherwise says what is wrong and moves to the first problem. */
export function submit() {
  const step = app.co.step;
  const bad = (KEYS[step] ?? []).filter(k => show(k));
  summary(bad);
  if (bad.length) {
    input(bad[0])?.focus();
    return;
  }
  for (const k of KEYS[step] ?? []) {
    const v = input(k)!.value.trim();
    /* the card number is shown again as its last four digits only; the expiry and security code are not kept */
    if (k === 'cnum') app.co.d[k] = mask(v);
    else if (k !== 'cexp' && k !== 'ccvc') app.co.d[k] = v;
  }
  app.co.step++;
  route();
}

let attached = false;
export function attach() {
  if (attached) return;
  attached = true;
  document.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (!t.closest?.('#coform') || !t.id.startsWith('f-')) return;
    const k = t.id.slice(2) as Field;
    if (k === 'cnum') t.value = formatCard(t.value);
    if (k === 'cexp') t.value = formatExp(t.value);
    if (k === 'ccvc') t.value = t.value.replace(/\D/g, '').slice(0, 4);
    /* what was typed is kept for the tab, except card details */
    if (!['cnum', 'cexp', 'ccvc'].includes(k) && KEYS[1].concat(KEYS[2]).includes(k)) {
      app.co.d[k] = t.value;
      keep();
    }
    /* a message already shown goes as soon as the value is right */
    if (t.getAttribute('aria-invalid') === 'true') show(k);
  });
  document.addEventListener('focusout', e => {
    const t = e.target as HTMLInputElement;
    if (!t.closest?.('#coform') || !t.id.startsWith('f-') || !t.value.trim()) return;
    /* an empty field is only reported when the form is sent: leaving it to look at another is not a mistake */
    show(t.id.slice(2) as Field);
  });
  document.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-fix]');
    if (!a) return;
    e.preventDefault();
    input(a.dataset.fix!)?.focus();
  });
}
