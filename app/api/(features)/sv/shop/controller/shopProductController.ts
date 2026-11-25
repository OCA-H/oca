import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { HttpError } from "@/app/api/core/httpError";
import { ShopProductRepository } from "../repository/shopProductRepository";
import { ShopProductService } from "../services/shopProductService";

type ImageContext = { params: Promise<{ name: string }> };

/** How long a signed storage address for a product photo stays valid: a week. */
const IMAGE_LINK_LIFE = 7 * 24 * 60 * 60;
/** How long browsers and the CDN keep the redirect to it: a day, well inside the link's week. */
const IMAGE_REDIRECT_CACHE = 24 * 60 * 60;

export class ShopProductController extends BaseController {
  constructor(private readonly service: ShopProductService) {
    super();
  }

  /**
   * GET /api/shop/media/{name}
   * Public: a product photo. Redirects to a signed address on storage, so the photo downloads
   * straight from Supabase rather than through our functions. Every upload gets a new name, so an
   * address always means the same photo.
   */
  getImage = (_request: Request, context: ImageContext) =>
    this.handle(async () => {
      const { name } = await context.params;
      const url = await this.service.getImageUrl(name, IMAGE_LINK_LIFE);
      if (!url) throw HttpError.notFound("No such photo.");
      const cache = `public, max-age=${IMAGE_REDIRECT_CACHE}`;
      return new Response(null, { status: 307, headers: { Location: url, "Cache-Control": cache, "CDN-Cache-Control": cache } });
    });
}

export const shopProductRepository = new ShopProductRepository();
export const shopProductService = new ShopProductService(shopProductRepository);
export const shopProductController = new ShopProductController(shopProductService);
