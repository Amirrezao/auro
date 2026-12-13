/* Visits to the atelier: what can be booked, when the workshop is open, and what a booking becomes.
   Everything here is plain functions of dates and text, so it can be tested without a browser. */

export interface VisitKind {
  k: string;
  n: string;
  d: string;
  mins: number;
}
export const VISITS: VisitKind[] = [
  {
    k: 'consult',
    n: 'Consultation',
    d: 'Talk through a ring, a gift or a piece you have in mind.',
    mins: 45,
  },
  {
    k: 'bespoke',
    n: 'Bespoke design',
    d: 'Sit with the maker and plan a piece from the stone outwards.',
    mins: 60,
  },
  { k: 'sizing', n: 'Ring sizing', d: 'Be measured, and try sizes from the collection.', mins: 20 },
  {
    k: 'care',
    n: 'Collection or yearly check',
    d: 'Collect a piece, or have one checked and polished (free once a year).',
    mins: 20,
  },
];
export interface Booking {
  kind: string;
  day: string;
  time: string;
  name: string;
  email: string;
  note: string;
}
export const HOURS = 'Tuesday to Saturday, 10:00 to 17:00';
/** how many days ahead a visit can be booked */
export const AHEAD = 28;

const MS = 864e5;
/** A date written YYYY-MM-DD, as a number of days: all date sums go through UTC, so clock changes never move a day. */
const ord = (day: string) => Date.parse(day + 'T00:00:00Z') / MS;
const fromOrd = (n: number) => new Date(n * MS).toISOString().slice(0, 10);
/** 0 = Sunday */
export const weekday = (day: string) => new Date(ord(day) * MS).getUTCDay();
/** Today in the visitor's own calendar, as YYYY-MM-DD. */
export const todayLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromOrd(ord(s)) === s;

/** The days open for booking: from tomorrow, for AHEAD days, Tuesday to Saturday. */
export const openDays = (today: string) =>
  Array.from({ length: AHEAD }, (_, i) => fromOrd(ord(today) + i + 1)).filter(
    d => weekday(d) >= 2 && weekday(d) <= 6,
  );

/** Start times of a day: on the hour from 10:00, the last at 16:00 (Saturday 15:00). */
export const startTimes = (day: string) =>
  Array.from({ length: weekday(day) === 6 ? 6 : 7 }, (_, i) => `${String(10 + i).padStart(2, '0')}:00`);
/** A small fixed pattern of times already taken, so a day looks like a real diary and the same day always looks the same. */
const taken = (day: string, time: string) => {
  let h = 2166136261;
  for (const c of day + time) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % 100 < 28;
};
export const slots = (day: string) => startTimes(day).map(t => ({ t, free: !taken(day, t) }));
export const isFree = (day: string, time: string) => slots(day).some(s => s.t === time && s.free);
export const isOpen = (day: string, today: string) => openDays(today).includes(day);

const fmt = (day: string, o: Intl.DateTimeFormatOptions) =>
  new Date(ord(day) * MS).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
export const dayShort = (day: string) => fmt(day, { weekday: 'short', day: 'numeric', month: 'short' });
export const dayLong = (day: string) =>
  fmt(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Does the clock in London run one hour ahead of UTC (summer time) at this moment? It starts at 01:00 UTC on the last Sunday of March and ends at 01:00 UTC on the last Sunday of October. */
const lastSunday = (y: number, m: number) => {
  const last = Date.UTC(y, m + 1, 0);
  return last - new Date(last).getUTCDay() * MS;
};
export const londonOffsetHours = (utcMs: number) => {
  const y = new Date(utcMs).getUTCFullYear();
  return utcMs >= lastSunday(y, 2) + 36e5 && utcMs < lastSunday(y, 9) + 36e5 ? 1 : 0;
};
/** A London wall-clock time as a UTC instant. */
export const londonToUtc = (day: string, time: string) => {
  const [h, m] = time.split(':').map(Number);
  const guess = ord(day) * MS + (h * 60 + m) * 6e4;
  /* the offset at the instant itself: try summer time first, and keep it only if it holds at the result */
  const summer = guess - 36e5;
  return londonOffsetHours(summer) === 1 ? summer : guess;
};

export const kindOf = (k: string) => VISITS.find(v => v.k === k);
/** A short reference, the same for the same booking. */
export const refOf = (b: Booking) => {
  let h = 5381;
  for (const c of `${b.kind}|${b.day}|${b.time}|${b.email.toLowerCase()}`)
    h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return 'AU-' + h.toString(36).toUpperCase().padStart(6, '0').slice(-6);
};

const ics = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Lines longer than 75 characters are folded, as the calendar format asks. */
const fold = (l: string) => l.replace(/(.{75})(?=.)/g, '$1\r\n ');
const stamp = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
/** The booking as a calendar file (RFC 5545), in UTC so it lands at the right hour in any calendar. */
export function calendarFile(b: Booking, now = Date.now()) {
  const v = kindOf(b.kind)!;
  const start = londonToUtc(b.day, b.time);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Auro//Atelier visit//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${refOf(b)}@auro`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + v.mins * 6e4)}`,
    `SUMMARY:${ics('Auro atelier: ' + v.n)}`,
    `DESCRIPTION:${ics('Reference ' + refOf(b) + '. A concept store: this visit is not a real appointment.')}`,
    'LOCATION:Auro atelier\\, London',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}

export type Problems = Partial<Record<'kind' | 'day' | 'time' | 'name' | 'email', string>>;
/** What is missing or wrong in a booking, by field. Empty when it can be made. */
export function check(b: Partial<Booking>, today: string): Problems {
  const p: Problems = {};
  if (!b.kind || !kindOf(b.kind)) p.kind = 'Choose what the visit is for.';
  if (!b.day || !isOpen(b.day, today)) p.day = 'Choose a day.';
  else if (!b.time || !isFree(b.day, b.time)) p.time = 'Choose a time.';
  if (!b.name?.trim()) p.name = 'Enter your name.';
  if (!b.email?.trim()) p.email = 'Enter your email address.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim()))
    p.email = 'Check the email address: it should look like name@example.com.';
  return p;
}
/** A stored booking is used only if it is whole and still in the future. */
export function usable(x: unknown, today: string): Booking | null {
  const b = x as Booking | null;
  if (
    !b ||
    typeof b !== 'object' ||
    !kindOf(b.kind) ||
    !isDay(b.day) ||
    typeof b.time !== 'string' ||
    typeof b.name !== 'string' ||
    typeof b.email !== 'string'
  )
    return null;
  return ord(b.day) > ord(today) - 1
    ? {
        kind: b.kind,
        day: b.day,
        time: b.time,
        name: b.name,
        email: b.email,
        note: typeof b.note === 'string' ? b.note : '',
      }
    : null;
}
