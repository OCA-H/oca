import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { assertUploadSize, claimedUploadKind } from "@/app/api/core/fileUpload";
import { HttpError } from "@/app/api/core/httpError";
import { shopProductService } from "@/app/api/(features)/sv/shop/controller/shopProductController";
import { SHOP_IMAGE_RULES } from "@/app/api/(features)/sv/shop/services/shopProductService";
import { withStaffAuth } from "../../oca-admin/middleware/staffAuth";

type ProductContext = { params: Promise<{ id: string }> };

// The shop's range, edited from the OCA admin console (Shop Products). Open to super admins and
// sub admins, who also work the shop's orders (withStaffAuth). Every save refreshes the shop.
export class ShopProductAdminController extends BaseController {
  /** GET /api/sv/admin/shop-products: every product, hidden ones too, in shop order. */
  listProducts = withStaffAuth(() => this.handle(async () => this.ok({ data: await shopProductService.list() })));

  /** GET /api/sv/admin/shop-products/{id} */
  getProduct = withStaffAuth<ProductContext>((_request, _staff, _session, context) =>
    this.handle(async () => {
      const { id } = await context.params;
      return this.ok({ data: await shopProductService.get(Number(id)) });
    })
  );

  /** POST /api/sv/admin/shop-products { name, slug?, price, short, about[], care, images[], kind, color, crest, chart, unit, soldOut, active, sortOrder } */
  createProduct = withStaffAuth((request) =>
    this.handle(async () => {
      const product = await shopProductService.create(await this.readJson(request));
      return this.ok({ message: `${product.name} has been added to the shop.`, data: product }, 201);
    })
  );

  /** PATCH /api/sv/admin/shop-products/{id}: the same fields; the slug stays as it is. */
  updateProduct = withStaffAuth<ProductContext>((request, _staff, _session, context) =>
    this.handle(async () => {
      const { id } = await context.params;
      const product = await shopProductService.update(Number(id), await this.readJson(request));
      return this.ok({ message: `${product.name} has been saved. The shop now shows your changes.`, data: product });
    })
  );

  /** DELETE /api/sv/admin/shop-products/{id}: removes the product and its photos. Past orders are kept. */
  deleteProduct = withStaffAuth<ProductContext>((_request, _staff, _session, context) =>
    this.handle(async () => {
      const { id } = await context.params;
      const product = await shopProductService.delete(Number(id));
      return this.ok({ message: `${product.name} has been deleted from the shop.`, data: product });
    })
  );

  /**
   * POST /api/sv/admin/shop-products/media { fileName, contentType, size }: starts a photo upload.
   * The browser PUTs the file to the uploadUrl that comes back (straight to storage: Vercel turns
   * away bodies over 4.5 MB), then calls /media/confirm with the name.
   */
  startImageUpload = withStaffAuth((request) =>
    this.handle(async () => {
      const body = await this.readJson(request);
      assertUploadSize(Number(body.size), "images", SHOP_IMAGE_RULES);
      const kind = claimedUploadKind(String(body.contentType ?? ""), String(body.fileName ?? ""), "images", SHOP_IMAGE_RULES);
      return this.ok({ data: await shopProductService.startImageUpload(kind) }, 201);
    })
  );

  /** POST /api/sv/admin/shop-products/media/confirm { name }: checks the uploaded photo and returns its address. */
  confirmImageUpload = withStaffAuth((request) =>
    this.handle(async () => {
      const { name } = await this.readJson(request);
      if (typeof name !== "string") throw HttpError.badRequest("Say which upload to confirm.");
      return this.ok({ data: await shopProductService.finishImageUpload(name) });
    })
  );
}

export const shopProductAdminController = new ShopProductAdminController();
