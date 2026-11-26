import { ApiError, apiRequest } from '@/app/(view)/common/services/api.service';
import { signOutMember } from '@/app/(view)/common/helper/useAuth';
import type { BatchmateQuery } from '../helper';

/** One Columban in the results (see /api/sv/directory). */
export interface DirectoryEntry {
  id: number;
  name: string;
  batchYear: string | null;
  house: string | null;
  city: string | null;
}

export interface DirectoryResult {
  results: DirectoryEntry[];
  total: number;
  limit: number;
}

export const findBatchmatesService = {
  /**
   * Searches the member directory. A 401/403 means the session has ended: the member is signed
   * out in this tab, so the page shows the sign-in lock again, and the error is passed on.
   */
  async search(query: BatchmateQuery, signal?: AbortSignal): Promise<DirectoryResult> {
    const params = new URLSearchParams();
    (Object.keys(query) as (keyof BatchmateQuery)[]).forEach((key) => {
      const value = query[key].trim();
      if (value) params.set(key, value);
    });
    try {
      const { data } = await apiRequest<{ data: DirectoryResult }>(`/api/sv/directory?${params}`, { signal });
      return data;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await signOutMember();
      throw error;
    }
  },
};
