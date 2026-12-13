/* The journal pages, drawn again from the visitor's state. Fetched only when a journal page must be redrawn. */
import { jBySlug } from '../data/journal';
import { vArticle, vJournal } from './journal';

export const journalHTML = (key: string) => {
  const j = key.startsWith('journal-') ? jBySlug(key.slice(8)) : undefined;
  return j ? vArticle(j) : vJournal();
};
