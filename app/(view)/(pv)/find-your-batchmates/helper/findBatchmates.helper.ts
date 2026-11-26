/** What a member typed into the search form. */
export interface BatchmateQuery {
  name: string;
  batch: string;
  city: string;
  profession: string;
}

export const EMPTY_QUERY: BatchmateQuery = { name: '', batch: '', city: '', profession: '' };

const TITLES = /^(mr|mrs|ms|miss|dr|prof|col|lt|maj|capt|brig|gen|sh|shri|smt)\.?$/i;

export const findBatchmatesHelper = {
  /** "Batch, City" → ["Batch", "City"]. */
  tags: (list: string): string[] =>
    list
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),

  hasQuery: (query: BatchmateQuery) => Object.values(query).some((value) => value.trim()),

  /** "Mr. Aryan Kumar Mehra" → "AM", for the avatar. */
  initials: (name: string): string => {
    const words = name.trim().split(/\s+/).filter((word) => !TITLES.test(word));
    const first = words[0]?.[0] ?? '';
    const last = words.length > 1 ? words[words.length - 1][0] : '';
    return (first + last).toUpperCase() || '?';
  },

  /** The search, written out for an email to the Secretariat. */
  queryLines: (query: BatchmateQuery): string =>
    [
      query.name.trim() && `Name: ${query.name.trim()}`,
      query.batch.trim() && `Batch year: ${query.batch.trim()}`,
      query.city.trim() && `City: ${query.city.trim()}`,
      query.profession.trim() && `Profession: ${query.profession.trim()}`,
    ]
      .filter(Boolean)
      .join('\n'),
};
