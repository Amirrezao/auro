/* Splits the text of an element into letters or words so each piece can be animated from CSS.
   The reading copy stays honest:
   - screen readers, translation tools and copy and paste get the original text in a visually hidden copy (a label on a
     generic element is not valid, and a label is not always translated), while the pieces are hidden from them;
   - letters are whole graphemes (an emoji or an accented letter is never cut), found with Intl.Segmenter;
   - scripts whose letters join or reshape (Arabic, Indic scripts, Thai, Khmer, Myanmar) are only ever split into words,
     because a single joined letter drawn alone changes shape;
   - words never break in the middle: in letter mode every word is a no-wrap box that holds its letters.
   Each piece carries --i (its number) and the element gets --n (how many), so CSS can stagger from them. */
export type SplitBy = 'char' | 'word';

const JOINED = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿ऀ-෿฀-໿က-႟ក-៿]/;

const pieces = (text: string, by: 'grapheme' | 'word', lang: string): string[] => {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl)
    return [...new Intl.Segmenter(lang || undefined, { granularity: by }).segment(text)].map(s => s.segment);
  return by === 'word' ? text.split(/(\s+)/).filter(Boolean) : [...text];
};

const esc = (s: string) =>
  s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function splitText(el: HTMLElement, by: SplitBy = 'char'): HTMLElement[] {
  if (el.dataset.split)
    return [...el.querySelectorAll<HTMLElement>(el.dataset.split === 'word' ? '.wd' : '.ch')];
  const lang = el.closest('[lang]')?.getAttribute('lang') ?? document.documentElement.lang ?? '';
  const mode: SplitBy = by === 'char' && JOINED.test(el.textContent ?? '') ? 'word' : by;
  el.dataset.split = mode;

  const reading = document.createElement('span');
  reading.className = 'sr';
  reading.append(...[...el.childNodes].map(n => n.cloneNode(true)));

  const shown = document.createElement('span');
  shown.className = 'split';
  shown.setAttribute('aria-hidden', 'true');
  shown.append(...el.childNodes);

  let i = 0;
  const walk = document.createTreeWalker(shown, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    const html = pieces(t.data, 'word', lang)
      .map(w => {
        if (!w.trim()) return esc(w);
        if (mode === 'word') return `<span class="wd" style="--i:${i++}">${esc(w)}</span>`;
        const letters = pieces(w, 'grapheme', lang)
          .map(g => `<span class="ch" style="--i:${i++}">${esc(g)}</span>`)
          .join('');
        return `<span class="wd">${letters}</span>`;
      })
      .join('');
    const span = document.createElement('span');
    span.className = 'run';
    span.innerHTML = html;
    t.replaceWith(span);
  }
  el.style.setProperty('--n', String(i));
  el.replaceChildren(reading, shown);
  return [...el.querySelectorAll<HTMLElement>(mode === 'word' ? '.wd' : '.ch')];
}
