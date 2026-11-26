import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { HttpError } from "@/app/api/core/httpError";
import { RateLimiter } from "@/app/api/core/rateLimit";
import type { SessionData } from "@/app/api/core/session";
import { withSvAuth } from "../../middleware/svAuthMiddleware";
import { DirectoryRepository } from "../repository";
import { DirectoryService } from "../services";

/** Enough for anyone looking people up, too few to page through the whole roll. */
const searches = new RateLimiter(30, 60_000);

// Members only: withSvAuth turns away anyone not signed in.
export class DirectoryController extends BaseController {
  constructor(private readonly service: DirectoryService) {
    super();
  }

  /** GET /api/sv/directory?name=&batch=&city=&profession= */
  search = withSvAuth((request: Request, session: SessionData) =>
    this.handle(async () => {
      if (!searches.attempt(String(session.user.id))) {
        throw new HttpError(429, "That is a lot of searches in a short time. Please wait a minute and try again.");
      }
      const query = this.service.parse(new URL(request.url).searchParams);
      return this.ok({ data: await this.service.search(query) });
    })
  );
}

export const directoryController = new DirectoryController(new DirectoryService(new DirectoryRepository()));
