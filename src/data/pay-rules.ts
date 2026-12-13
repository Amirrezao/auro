/* What each checkout field accepts, and what to say when it does not. Messages name what is wrong (a missing @, a card
   number too short) rather than repeating one sentence. Plain functions, so they can be tested without a browser. */

export type Field =
  'name' | 'email' | 'addr' | 'city' | 'post' | 'country' | 'cname' | 'cnum' | 'cexp' | 'ccvc';

const UK = /^(uk|u\.k\.|gb|great britain|united kingdom|england|scotland|wales|northern ireland)$/i;
const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

/** The digits of a card number pass the Luhn check, as every real card number does. */
export const luhn = (digits: string) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i];
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
};
/** A card number as it is printed: groups of four (4-6-5 for the two kinds that start 34 or 37). */
export const formatCard = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 19);
  return /^3[47]/.test(d)
    ? [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(' ')
    : (d.match(/.{1,4}/g) ?? []).join(' ');
};
/** An expiry as it is printed on the card: MM/YY. A first digit above 1 can only be a month from 02 to 09. */
export const formatExp = (v: string) => {
  let d = v.replace(/\D/g, '').slice(0, 4);
  if (d.length === 1 && +d > 1) d = '0' + d;
  return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d.length === 2 && v.length > 2 ? d + '/' : d;
};
/** Keeps only the last four digits of a card number, for showing. */
export const mask = (v: string) => '•••• ' + v.replace(/\D/g, '').slice(-4);

/** What is wrong with a value, or null. `now` is a date, `country` the country typed so far. */
export function problem(k: Field, raw: string, o: { country?: string; now?: Date } = {}): string | null {
  const v = raw.trim();
  if (!v) {
    return {
      name: 'Enter your full name.',
      email: 'Enter your email address.',
      addr: 'Enter your street address.',
      city: 'Enter your town or city.',
      post: 'Enter your postcode.',
      country: 'Enter your country.',
      cname: 'Enter the name on the card.',
      cnum: 'Enter the card number.',
      cexp: 'Enter the expiry date, month then year.',
      ccvc: 'Enter the security code from the back of the card.',
    }[k];
  }
  switch (k) {
    case 'name':
      return /\s/.test(v) ? null : 'Enter your first and last name.';
    case 'email':
      if (/\s/.test(v)) return 'Remove the spaces from the email address.';
      if (!v.includes('@')) return 'An email address needs an @, like name@example.com.';
      if (v.indexOf('@') === 0) return 'Add the part before the @, like name@example.com.';
      if (!/@[^@]+\.[^@.]+$/.test(v)) return 'Add the part after the @, like example.com.';
      return null;
    case 'post':
      return UK.test((o.country ?? '').trim()) && !POSTCODE.test(v)
        ? 'That does not look like a UK postcode. They look like SW1A 1AA.'
        : null;
    case 'cnum': {
      const d = v.replace(/\s/g, '');
      if (/\D/.test(d)) return 'Use digits only.';
      if (d.length < 12) return `A card number has 12 to 19 digits; this has ${d.length}.`;
      if (d.length > 19) return 'A card number has at most 19 digits.';
      return luhn(d) ? null : 'Check the number: it does not match a real card number.';
    }
    case 'cexp': {
      const m = /^(\d{2})\/(\d{2})$/.exec(v);
      if (!m) return 'Write the expiry as MM/YY, for example 09/28.';
      if (+m[1] < 1 || +m[1] > 12) return 'The month must be from 01 to 12.';
      const now = o.now ?? new Date();
      /* a card is good until the end of its month */
      return 2000 + +m[2] < now.getFullYear() ||
        (2000 + +m[2] === now.getFullYear() && +m[1] < now.getMonth() + 1)
        ? 'This card has expired.'
        : null;
    }
    case 'ccvc':
      return /^\d{3,4}$/.test(v) ? null : 'The security code is 3 or 4 digits.';
    default:
      return null;
  }
}
