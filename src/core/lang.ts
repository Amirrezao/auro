/* The visitor's language. English is what every page is written in; French is applied in the browser by the
   i18n module, which is only fetched when it has been chosen. More languages are added by one dictionary file in src/i18n. */
import { app } from './store';
import type { Lang } from '../i18n/types';

export const NAMES: Record<Lang, string> = { en: 'English', fr: 'Français' };

export function storedLang(): Lang {
  try {
    const l = localStorage.getItem('auro-lang');
    if (l === 'fr') return l;
  } catch (e) {}
  return 'en';
}

/** The language picker. Each name is written in its own language and is never translated. */
export const langSelect = (id: string, current: Lang = 'en') =>
  `<label class="vh" for="${id}">Language</label><select id="${id}" translate="no">${(
    Object.keys(NAMES) as Lang[]
  )
    .map(l => `<option value="${l}" lang="${l}"${l === current ? ' selected' : ''}>${NAMES[l]}</option>`)
    .join('')}</select>`;

export function setup() {
  app.lang = storedLang();
  const sel = document.getElementById('lang') as HTMLSelectElement | null;
  if (sel) sel.value = app.lang;
  document.addEventListener('change', e => {
    const t = e.target as HTMLSelectElement;
    if (t.id !== 'lang' && t.id !== 'lang-m') return;
    try {
      localStorage.setItem('auro-lang', t.value);
    } catch (err) {}
    location.reload();
  });
  if (app.lang !== 'en') import('../i18n/translate').then(m => m.start(app.lang));
}
