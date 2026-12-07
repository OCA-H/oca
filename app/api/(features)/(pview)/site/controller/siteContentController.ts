import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { HttpError } from "@/app/api/core/httpError";
import { SiteContentRepository } from "../repository/siteContentRepository";
import { SiteContentService } from "../services/siteContentService";

type MediaContext = { params: Promise<{ path: string[] }> };

/**
 * How long browsers keep the redirect: a week. Vercel's CDN keeps it for a year (until the next
 * deploy), so this function runs about once per file. The address it points at never changes.
 */
const MEDIA_REDIRECT_CACHE = `public, max-age=${7 * 24 * 60 * 60}`;
const MEDIA_REDIRECT_CDN_CACHE = `public, max-age=${365 * 24 * 60 * 60}`;

export class SiteContentController extends BaseController {
  constructor(private readonly service: SiteContentService) {
    super();
  }

  /**
   * GET /api/site/media/{section path}/{file}[?download=1]
   * Public: the images, videos and documents the public pages show. The file itself is not sent
   * from here: this redirects to its lasting address in the public storage bucket, so the browser
   * downloads it (video seeking included) straight from Supabase and none of it passes through our
   * functions, which on Vercel count against Fast Origin Transfer. Each upload gets a new name, so
   * an address always means the same file: the redirect and the file are both cached for long, and
   * a returning visitor downloads nothing again.
   */
  getMedia = (request: Request, context: MediaContext) =>
    this.handle(async () => {
      const { path } = await context.params;
      const download = new URL(request.url).searchParams.has("download");
      const url = this.service.getMediaUrl(path, download);
      if (!url) throw HttpError.notFound("No such file.");
      return new Response(null, {
        status: 307,
        headers: { Location: url, "Cache-Control": MEDIA_REDIRECT_CACHE, "CDN-Cache-Control": MEDIA_REDIRECT_CDN_CACHE },
      });
    });
}

export const siteContentService = new SiteContentService(new SiteContentRepository());
export const siteContentController = new SiteContentController(siteContentService);
