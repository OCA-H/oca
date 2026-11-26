// The member directory reads the users table; it has no table of its own.

/** What a member searched for. Every field is optional, but at least one must be filled. */
export interface DirectoryQuery {
  name: string;
  batch: string;
  city: string;
  profession: string;
}

/**
 * One Columban in the results. Only what the page promises is shown by default (name, batch and
 * city, plus house): profession, email and phone stay hidden until members can switch them on.
 */
export interface DirectoryEntry {
  id: number;
  name: string;
  batchYear: string | null;
  house: string | null;
  city: string | null;
}

export interface DirectoryResult {
  results: DirectoryEntry[];
  /** How many match in all; results stop at DIRECTORY_LIMIT. */
  total: number;
  limit: number;
}

export const DIRECTORY_LIMIT = 50;
