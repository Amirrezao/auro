import type { JournalEntry } from '../types';
import { byId } from '../data/catalogue';
import { JOURNAL } from '../data/journal';
import { bodyHTML, readTime, sections } from '../data/journal-text';
import { card } from './shared';
import { imageId, picture } from '../ui/picture';
import { hueVar } from '../data/hue';

/* ---------- journal ---------- */
const jImg = (j: JournalEntry) =>
  `<div class="frame art jart" style="${hueVar(j.h)}">${picture(imageId(j.img), { size: 'panel', cls: 'photo', lazy: true })}</div>`;
export function vJournal() {
  const [lead, ...rest] = JOURNAL;
  return `<div class="wrap"><div class="phead"><h1>Journal</h1><p>Notes from the bench on stones, settings and keeping fine jewellery for a lifetime.</p></div>
  <a class="jlead" href="#journal-${lead.slug}">${jImg(lead)}<div><p class="jdate">${lead.kind} · ${lead.date} · ${readTime(lead)}</p><h2>${lead.title}</h2><p>${lead.dek}</p></div></a>
  <div class="row2">${rest.map(jcard).join('')}</div></div><div style="height:120px"></div>`;
}
const jcard = (o: JournalEntry) =>
  `<a class="jcard" href="#journal-${o.slug}">${jImg(o)}<p class="jdate">${o.kind} · ${o.date} · ${readTime(o)}</p><h3>${o.title}</h3><p>${o.dek}</p></a>`;
export function vArticle(j: JournalEntry) {
  const next = JOURNAL[(JOURNAL.indexOf(j) + 1) % JOURNAL.length];
  return `<div class="readbar" aria-hidden="true"></div><article class="wrap post"><p class="crumb" style="padding-top:30px"><a href="#journal">Journal</a> / ${j.title}</p>
    <header><p class="jdate">${j.kind}</p><h1>${j.title}</h1><p class="dek">${j.dek}</p><p class="jdate">${j.date} · ${readTime(j)}</p></header>${jImg(j)}
    <div class="pgrid"><aside class="pside"><nav class="toc" aria-labelledby="toc-h"><h2 id="toc-h">In this article</h2><ol>${sections(
      j,
    )
      .map(x => `<li><a href="#${x.id}">${x.t}</a></li>`)
      .join('')}</ol></nav></aside>
    <div class="pbody"><div class="sum"><h2>The short version</h2><ul>${j.sum.map(x => `<li>${x}</li>`).join('')}</ul></div>${bodyHTML(j)}
    <p class="pshare"><button class="lb" type="button" data-act="jshare">Share this article</button></p></div></div></article>
  <section class="sec t0"><div class="wrap"><div class="shead"><h2>In this story</h2></div><div class="row3">${j.pieces.map(id => card(byId(id)!)).join('')}</div>
    <div class="shead" style="margin-top:90px"><h2>Read next</h2></div>
    ${jcard(next)}<p class="jall"><a class="u" href="#journal">All journal entries</a></p></div></section>`;
}
