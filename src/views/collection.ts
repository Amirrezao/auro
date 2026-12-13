import type { Piece } from '../types';
import { app } from '../core/store';
import { STONES, TYPES, fmt } from '../data/catalogue';
import { editorial, recentHTML } from './shared';
import { countFor, listed, maxLabel, raiseTo } from './shop';
import { hueVar } from '../data/hue';

/* ---------- collection ---------- */
export function gridHTML(l: Piece[]) {
  if (!l.length) {
    /* say which single change would bring pieces back, rather than leave the visitor to guess */
    const to = raiseTo();
    const fix =
      to && to > app.flt.max
        ? `<button class="cta" data-act="maxto" data-v="${to}">Raise the limit to ${fmt(to)}</button> `
        : '';
    return `<div class="empty"><h2>Nothing matches</h2><p>${to && to > app.flt.max ? `Nothing in this kind of piece costs less than ${fmt(to)}.` : 'Try another stone, or clear the filters.'}</p>${fix}<button class="${fix ? 'lb' : 'cta'}" data-act="clear">Clear filters</button></div>`;
  }
  return editorial(l);
}
/** What is filtering the list now, each as a button that takes it off, and one to clear them all. */
export function appliedHTML() {
  const f = app.flt;
  const t: [string, string, string][] = [];
  if (f.type !== 'all') t.push(['type', f.type, TYPES[f.type as keyof typeof TYPES] ?? f.type]);
  if (f.stone !== 'all') t.push(['stone', f.stone, STONES[f.stone]?.name ?? f.stone]);
  if (f.max < 9000) t.push(['max', '', 'Up to ' + fmt(f.max)]);
  if (!t.length) return '<div class="applied" id="applied" hidden></div>';
  return `<div class="applied" id="applied"><span class="vh">Filters applied:</span>${t
    .map(
      ([g, v, n]) =>
        `<button class="tag" data-act="unflt" data-g="${g}" data-v="${v}" aria-label="Remove filter: ${n}">${n}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>`,
    )
    .join('')}${t.length > 1 ? '<button class="lb" data-act="clear">Clear all</button>' : ''}</div>`;
}
export function vCollection() {
  const chip = (g: 'type' | 'stone', v: string, t: string, h?: number) => {
    const n = countFor(g, v),
      on = app.flt[g] === v;
    return `<button class="chip" data-act="flt" data-g="${g}" data-v="${v}" aria-pressed="${on}"${n === 0 && !on ? ' disabled' : ''}${h != null ? ` style="${hueVar(h)}"` : ''}>${h != null ? '<i class="dot"></i>' : ''}${t}<span class="n" data-cnt>${n}</span></button>`;
  };
  const l = listed();
  return `<div class="wrap"><div class="phead"><h1>Collection</h1><p>Twelve pieces in 18-carat gold, each made to order in about three weeks.</p></div>
  <div class="fbar">
    <div class="frow2" role="group" aria-label="Filter by type">${chip('type', 'all', 'All')}${Object.entries(
      TYPES,
    )
      .map(([k, v]) => chip('type', k, v))
      .join('')}</div>
    <div class="frow2" role="group" aria-label="Filter by stone">${chip('stone', 'all', 'Any stone')}${Object.entries(
      STONES,
    )
      .map(([k, s]) => chip('stone', k, s.name, s.h))
      .join('')}</div>
    <div class="tools"><span class="cnt" id="cnt" role="status" tabindex="-1">${l.length} ${l.length === 1 ? 'piece' : 'pieces'}</span>
      <label for="max" class="tpick"><span class="tl">Price</span><span id="maxv">${maxLabel()}</span><input type="range" id="max" min="1500" max="9000" step="250" value="${app.flt.max}" style="--p:${((app.flt.max - 1500) / 75).toFixed(1)}%"></label>
      <label for="sort" class="tpick"><span class="tl">Sort</span><select id="sort"><option value="featured">Featured</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option></select></label></div>
  </div>
  ${appliedHTML()}
  <h2 class="vh">Pieces</h2><div id="grid" style="padding-bottom:100px">${gridHTML(l)}</div></div>${recentHTML()}`;
}
