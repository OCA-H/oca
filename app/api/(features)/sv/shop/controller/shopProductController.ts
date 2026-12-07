import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { HttpError } from "@/app/api/core/httpError";
import { ShopProductRepository } from "../repository/shopProductRepository";
import { ShopProductService } from "../services/shopProductService";

type ImageContext = { params: Promise<{ name: string }> };

/** How long browsers (a week) and Vercel's CDN (a year, until the next deploy) keep the redirect; its target never changes. */
const IMAGE_REDIRECT_CACHE = `public, max-age=${7 * 24 * 60 * 60}`;
const IMAGE_REDIRECT_CDN_CACHE = `public, max-age=${365 * 24 * 60 * 60}`;

export class ShopProductController extends BaseController {
  constructor(private readonly service: ShopProductService) {
    super();
  }

  /**
   * GET /api/shop/media/{name}
   * Public: a product photo. Redirects to its lasting address in the public storage bucket, so the
   * photo downloads straight from Supabase rather than through our functions, and browsers keep it.
   * Every upload gets a new name, so an address always means the same photo.
   */
  getImage = (_request: Request, context: ImageContext) =>
    this.handle(async () => {
      const { name } = await context.params;
      const url = this.service.getImageUrl(name);
      if (!url) throw HttpError.notFound("No such photo.");
      return new Response(null, {
        status: 307,
        headers: { Location: url, "Cache-Control": IMAGE_REDIRECT_CACHE, "CDN-Cache-Control": IMAGE_REDIRECT_CDN_CACHE },
      });
    });
}

export const shopProductRepository = new ShopProductRepository();
export const shopProductService = new ShopProductService(shopProductRepository);
export const shopProductController = new ShopProductController(shopProductService);
