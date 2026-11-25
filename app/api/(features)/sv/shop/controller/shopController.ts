import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { UserRepository } from "@/app/api/(features)/(pview)/auth/repository/userRepository";
import { verifySvAuth } from "../../middleware/svAuthMiddleware";
import { ShopOrderRepository } from "../repository/shopOrderRepository";
import { ShopOrderService, shopOrderPath } from "../services/shopOrderService";

const ORDERS_PATH = "/sv/shop/orders";
const SIGN_IN_MESSAGE = "Please sign in to shop.";

// The shop is for signed-in members. Members read their orders on the server-rendered order pages
// (/sv/shop/orders), which call the service directly; these routes start and finish a payment.
export class ShopController extends BaseController {
  constructor(private readonly service: ShopOrderService) {
    super();
  }

  /**
   * POST /api/sv/shop/checkout { lines: [{ slug, size, qty }], delivery: {...}, source }
   * Signed-in members only. Prices the order, stores it as pending and returns what the browser
   * posts to CCAvenue.
   */
  async checkout(request: Request): Promise<Response> {
    return this.handle(async () => {
      const session = await verifySvAuth(request, { unauthorizedMessage: SIGN_IN_MESSAGE });
      const checkout = await this.service.checkout(session, await this.readJson(request), this.baseUrl(request));
      return this.ok({ data: checkout }, 201);
    });
  }

  /**
   * POST /api/sv/shop/payment/response
   * CCAvenue's redirect_url and cancel_url. The browser arrives here from CCAvenue's site, which does
   * not carry the session cookie, so proxy.ts lets this one through: the response is trusted because
   * only CCAvenue can encrypt it with our working key. Redirects to the (signed-in) order page,
   * which shows the result to the member who placed it.
   */
  async paymentResponse(request: Request): Promise<Response> {
    let target = new URL(ORDERS_PATH, this.baseUrl(request));
    let form: FormData | null = null;
    try {
      form = await this.readForm(request);
      const order = await this.service.handleGatewayResponse(String(form.get("encResp") ?? ""), this.baseUrl(request));
      target = new URL(shopOrderPath(order.orderId), this.baseUrl(request));
      target.searchParams.set("placed", "1");
    } catch (error) {
      console.error("CCAvenue shop response failed:", error);
      const orderNo = form?.get("orderNo");
      if (typeof orderNo === "string" && /^[A-Z0-9]{1,30}$/.test(orderNo)) {
        target = new URL(shopOrderPath(orderNo), this.baseUrl(request));
        target.searchParams.set("placed", "1");
      }
      target.searchParams.set("error", "1");
    }
    return Response.redirect(target, 303);
  }
}

export const shopOrderRepository = new ShopOrderRepository();
export const shopOrderService = new ShopOrderService(shopOrderRepository, new UserRepository());
export const shopController = new ShopController(shopOrderService);
