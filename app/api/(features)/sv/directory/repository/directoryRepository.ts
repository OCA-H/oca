import "server-only";
import { and, asc, count, eq, sql, type SQL } from "drizzle-orm";
import { BaseRepository } from "@/app/api/core/baseRepository";
import { containsPattern } from "@/app/api/core/pagination";
import { users } from "@/app/api/(features)/(pview)/auth/schema";
import type { DirectoryQuery } from "../schema";

/** Home city: the profile's address, else the older flat metadata.city. */
const city = sql<string | null>`nullif(coalesce(nullif(${users.metadata} #>> '{address,city}', ''), ${users.metadata} ->> 'city'), '')`;
/** Everything that says what a member does: designation, industry and organisation. */
const profession = sql`concat_ws(' ', ${users.metadata} #>> '{office,designation}', ${users.metadata} #>> '{office,industry}', ${users.metadata} #>> '{office,organisation}', ${users.metadata} ->> 'designation')`;
/** The name as members know it: first name, else the full name, for sorting. */
const nameSort = sql`lower(coalesce(nullif(${users.metadata} #>> '{name,firstName}', ''), ${users.fullName}))`;

export class DirectoryRepository extends BaseRepository {
  private where(query: DirectoryQuery): SQL | undefined {
    // "aryan mehra" matches "Mr. Aryan Kumar Mehra": every word must appear somewhere in the name.
    const words = query.name.split(/\s+/).filter(Boolean);
    return and(
      eq(users.status, "active"),
      ...words.map((word) => sql`${users.fullName} ilike ${containsPattern(word)}`),
      query.batch ? sql`${users.batchYear} ilike ${containsPattern(query.batch)}` : undefined,
      query.city ? sql`${city} ilike ${containsPattern(query.city)}` : undefined,
      query.profession ? sql`${profession} ilike ${containsPattern(query.profession)}` : undefined
    );
  }

  /** Matching members by batch then name, and how many match in all. */
  async search(query: DirectoryQuery, limit: number) {
    const where = this.where(query);
    const [rows, [{ n }]] = await Promise.all([
      this.db
        .select({ id: users.id, name: users.fullName, batchYear: users.batchYear, house: users.house, city })
        .from(users)
        .where(where)
        .orderBy(sql`${users.batchYear} asc nulls last`, nameSort, asc(users.id))
        .limit(limit),
      this.db.select({ n: count() }).from(users).where(where),
    ]);
    return { rows, total: Number(n) };
  }
}
