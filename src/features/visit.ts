/* Booking a visit to the atelier. Loaded only when the booking section is about to be seen.
   The choices are real radio buttons in groups (kind, day, time), so the keyboard and screen readers work as they do
   anywhere; the form says what is wrong beside each field and moves to the first one. Nothing is sent: a concept store
   keeps the booking in this browser and says so. The confirmation can be added to a calendar, changed or cancelled. */
import { esc } from '../data/catalogue';
import type { Booking } from '../data/visit';
import {
  VISITS,
  calendarFile,
  check,
  dayLong,
  dayShort,
  kindOf,
  openDays,
  refOf,
  slots,
  todayLocal,
  usable,
} from '../data/visit';

const KEY = 'auro-visit';
const stored = (): Booking | null => {
  try {
    return usable(JSON.parse(localStorage.getItem(KEY) || 'null'), todayLocal());
  } catch {
    return null;
  }
};
const put = (b: Booking | null) => {
  try {
    if (b) localStorage.setItem(KEY, JSON.stringify(b));
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the booking lives on the page only */
  }
};

const chip = (name: string, value: string, label: string, o: { on?: boolean; off?: boolean } = {}) =>
  `<label class="vchip"><input class="sr" type="radio" name="${name}" value="${value}"${o.on ? ' checked' : ''}${o.off ? ' disabled' : ''}><span>${label}</span></label>`;

function timesHTML(day: string, time?: string) {
  if (!day) return '<p class="vhint">Choose a day to see the times.</p>';
  const s = slots(day);
  if (!s.some(x => x.free))
    return '<p class="vhint">Every time on this day is taken. Choose another day.</p>';
  return `<div class="vchips">${s.map(x => chip('time', x.t, x.free ? x.t : `${x.t}<small> taken</small>`, { on: x.t === time && x.free, off: !x.free })).join('')}</div>`;
}

function formHTML(b?: Partial<Booking>) {
  const today = todayLocal();
  const days = openDays(today);
  const day = b?.day && days.includes(b.day) ? b.day : '';
  return `<form class="vform" novalidate aria-label="Book a visit">
    <p class="demo">This is a concept store. Nothing is sent and nobody will be expecting you: the visit is kept in this browser only.</p>
    <fieldset class="vf" id="vf-kind"><legend class="formh">What is the visit for?</legend>
      <div class="vkinds">${VISITS.map(v => `<label class="radio"><input type="radio" name="kind" value="${v.k}"${b?.kind === v.k ? ' checked' : ''}><div><strong>${v.n}</strong><span>${v.d}</span></div><em>${v.mins} min</em></label>`).join('')}</div>
      <p class="err" id="e-kind" role="alert" hidden></p></fieldset>
    <fieldset class="vf" id="vf-day"><legend class="formh">Which day?</legend>
      <div class="vchips">${days.map(d => chip('day', d, dayShort(d), { on: d === day })).join('')}</div>
      <p class="err" id="e-day" role="alert" hidden></p></fieldset>
    <fieldset class="vf" id="vf-time"><legend class="formh">What time? <small>UK time</small></legend>
      <div id="vtimes" aria-live="polite">${timesHTML(day, b?.time)}</div>
      <p class="err" id="e-time" role="alert" hidden></p></fieldset>
    <h2 class="formh">Who is coming?</h2>
    <div class="form">
      <div class="field"><label for="v-name">Name</label><input class="text" id="v-name" name="name" type="text" autocomplete="name" value="${esc(b?.name ?? '')}"><p class="err" id="e-name" role="alert" hidden></p></div>
      <div class="field"><label for="v-email">Email</label><input class="text" id="v-email" name="email" type="email" inputmode="email" autocomplete="email" value="${esc(b?.email ?? '')}"><p class="err" id="e-email" role="alert" hidden></p></div>
      <div class="field full"><label for="v-note">Anything we should know? (optional)</label><textarea class="text" id="v-note" name="note" rows="3">${esc(b?.note ?? '')}</textarea></div>
    </div>
    <p class="actions"><button class="cta" type="submit">Book this visit</button></p>
  </form>`;
}

function doneHTML(b: Booking) {
  const v = kindOf(b.kind)!;
  return `<div class="vdone" role="status">
    <h3 class="formh" tabindex="-1" id="vdone-h">Your visit is booked</h3>
    <p class="vsum"><b>${v.n}</b>, about ${v.mins} minutes<br>${dayLong(b.day)} at ${b.time} (UK time)</p>
    <p class="vref">Reference <b>${refOf(b)}</b></p>
    <p class="demo">This is a concept store: no confirmation has been sent and nobody will be expecting you. The visit is kept in this browser only.</p>
    <p class="actions"><button class="cta" type="button" data-v="ics">Add to calendar</button><button class="lb" type="button" data-v="change">Change</button><button class="lb" type="button" data-v="cancel">Cancel this visit</button></p>
  </div>`;
}

export function mount(root: HTMLElement) {
  const show = (html: string, focus?: string) => {
    root.innerHTML = html;
    if (focus) root.querySelector<HTMLElement>(focus)?.focus({ preventScroll: false });
  };
  const b0 = stored();
  show(b0 ? doneHTML(b0) : formHTML());

  root.addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    const form = t.closest('form');
    if (!form) return;
    if (t.name === 'day') {
      const box = root.querySelector('#vtimes')!;
      box.innerHTML = timesHTML(t.value);
      root.querySelector<HTMLElement>('#e-time')!.hidden = true;
    }
    root.querySelector<HTMLElement>(`#e-${t.name}`)?.setAttribute('hidden', '');
    if (t.name === 'name' || t.name === 'email') t.removeAttribute('aria-invalid');
  });

  root.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const get = (k: string) => String(f.get(k) ?? '');
    const b: Booking = {
      kind: get('kind'),
      day: get('day'),
      time: get('time'),
      name: get('name').trim(),
      email: get('email').trim(),
      note: get('note').trim(),
    };
    const bad = check(b, todayLocal());
    for (const k of ['kind', 'day', 'time', 'name', 'email'] as const) {
      const p = root.querySelector<HTMLElement>(`#e-${k}`)!;
      p.hidden = !bad[k];
      p.textContent = bad[k] ?? '';
      const input = root.querySelector<HTMLElement>(`#v-${k}`);
      if (input) {
        if (bad[k]) {
          input.setAttribute('aria-invalid', 'true');
          input.setAttribute('aria-describedby', `e-${k}`);
        } else input.removeAttribute('aria-invalid');
      }
    }
    const first = (['kind', 'day', 'time', 'name', 'email'] as const).find(k => bad[k]);
    if (first) {
      (
        root.querySelector<HTMLElement>(`#v-${first}`) ??
        root.querySelector<HTMLElement>(`#vf-${first} input:not(:disabled)`)
      )?.focus();
      return;
    }
    put(b);
    show(doneHTML(b), '#vdone-h');
  });

  root.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
    const cur = stored();
    if (!a || !cur) return;
    if (a.dataset.v === 'ics') {
      const url = URL.createObjectURL(new Blob([calendarFile(cur)], { type: 'text/calendar' }));
      const l = document.createElement('a');
      l.href = url;
      l.download = `auro-visit-${refOf(cur)}.ics`;
      document.body.append(l);
      l.click();
      l.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    if (a.dataset.v === 'change') show(formHTML(cur), '#vf-kind input');
    if (a.dataset.v === 'cancel') {
      put(null);
      show(formHTML(), '#vf-kind input');
    }
  });
}
