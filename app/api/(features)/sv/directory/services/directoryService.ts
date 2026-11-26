import "server-only";
import { HttpError } from "@/app/api/core/httpError";
import { DIRECTORY_LIMIT, type DirectoryQuery, type DirectoryResult } from "../schema";
import type { DirectoryRepository } from "../repository";

const MAX_FIELD = 100;
const field = (value: string | null) => (value ?? "").trim().replace(/\s+/g, " ").slice(0, MAX_FIELD);

export class DirectoryService {
  constructor(private readonly directory: DirectoryRepository) {}

  /** ?name=&batch=&city=&profession= → the query, or a 400 when nothing useful was given. */
  parse(params: URLSearchParams): DirectoryQuery {
    const query = {
      name: field(params.get("name")),
      batch: field(params.get("batch")),
      city: field(params.get("city")),
      profession: field(params.get("profession")),
    };
    if (!Object.values(query).some(Boolean)) throw HttpError.badRequest("Enter a name or a batch year to search for.");
    if (query.name && query.name.replace(/\s/g, "").length < 2) {
      throw HttpError.badRequest("Type at least two letters of the name.", { name: "Type at least two letters." });
    }
    return query;
  }

  async search(query: DirectoryQuery): Promise<DirectoryResult> {
    const { rows, total } = await this.directory.search(query, DIRECTORY_LIMIT);
    return { results: rows, total, limit: DIRECTORY_LIMIT };
  }
}
