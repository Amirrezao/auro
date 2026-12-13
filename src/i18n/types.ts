export type Lang = 'en' | 'fr';
/** One language's interface text. Months and days run January to December and Monday to Sunday. */
export interface Dict {
  months: string[];
  monthsShort: string[];
  days: string[];
  daysShort: string[];
  phrases: Record<string, string>;
}
