import "server-only";
import { after } from "next/server";
import { BaseController } from "@/app/api/core/baseController";
import { HttpError } from "@/app/api/core/httpError";
import { Mailer } from "@/app/api/core/mailer";
import { RateLimiter, clientIp } from "@/app/api/core/rateLimit";
import { UserService, maskEmail, type OtpPurpose } from "../services/userService";
import { UserRepository } from "../repository/userRepository";
import { PasswordResetRepository } from "../repository/passwordResetRepository";
import { LoginCodeRepository } from "../repository/loginCodeRepository";
import {
  buildSessionCookieHeader,
  buildClearSessionCookieHeader,
  verifySessionToken,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from "@/app/api/core/auth";

// Codes can be abused to spam a member's inbox, so sends are limited per visitor and per account
// identifier. Checks are limited per visitor against guessing (each code also allows only 5 tries).
const otpSendsPerIp = new RateLimiter(10, 60 * 60 * 1000);
const otpSendsPerIdentifier = new RateLimiter(5, 60 * 60 * 1000);
const otpChecksPerIp = new RateLimiter(20, 15 * 60 * 1000);
const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const NO_IDENTIFIER = "Please enter your Member ID, User ID, Email ID, or Mobile number.";
const purposeOf = (value: unknown): OtpPurpose => (value === "reset" ? "reset" : "sign-in");

export class UserController extends BaseController {
  constructor(private readonly service: UserService) {
    super();
  }

  /**
   * POST /api/auth/sign-in
   * Authenticates user and sets HTTP-only session cookie.
   */
  async signIn(request: Request): Promise<Response> {
    return this.handle(async () => {
      const body = await this.readJson(request);

      const userIdentifier = (
        (body.user as string) ||
        (body.identifier as string) ||
        (body.email as string) ||
        ""
      ).trim();

      const password = ((body.pass as string) || (body.password as string) || "").trim();

      if (!userIdentifier) {
        throw HttpError.badRequest("Please enter your Member ID, User ID, Email ID, or Mobile number.");
      }
      if (!password) {
        throw HttpError.badRequest("Please enter your password.");
      }

      const { user, token } = await this.service.signIn(userIdentifier, password);

      const cookieHeader = buildSessionCookieHeader(token);

      return new Response(
        JSON.stringify({
          ok: true,
          message: "Signed in successfully.",
          data: user,
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Set-Cookie": cookieHeader,
          },
        }
      );
    });
  }

  /**
   * POST /api/auth/otp/send  { identifier: member ID / user ID / email / mobile, purpose }
   * Emails a one-time code to the matching active member's email address, and answers with that
   * address masked so the member knows where to look. Sending runs after the response.
   */
  async sendOtp(request: Request): Promise<Response> {
    return this.handle(async () => {
      const body = await this.readJson(request);
      const identifier = str(body.identifier);
      if (!identifier) throw HttpError.badRequest(NO_IDENTIFIER, { identifier: NO_IDENTIFIER });

      if (!otpSendsPerIp.attempt(clientIp(request)) || !otpSendsPerIdentifier.attempt(identifier.toLowerCase())) {
        throw new HttpError(429, TOO_MANY);
      }
      await Mailer.ensureReady();
      const user = await this.service.findOtpRecipient(identifier);

      const purpose = purposeOf(body.purpose);
      const baseUrl = this.baseUrl(request);
      after(() =>
        this.service.sendOtp(user, purpose, baseUrl).catch((error) => {
          console.error("Sending one-time code failed:", error);
        })
      );

      return this.ok({ message: "Code sent.", data: { email: maskEmail(user.email) } });
    });
  }

  /**
   * POST /api/auth/otp/verify  { identifier, code, purpose: "sign-in" | "reset" }
   * sign-in: sets the session cookie, as a password sign-in does.
   * reset: returns a reset token for the reset password page.
   */
  async verifyOtp(request: Request): Promise<Response> {
    return this.handle(async () => {
      const body = await this.readJson(request);
      const identifier = str(body.identifier);
      const code = str(body.code).replace(/\s/g, "");
      if (!identifier) throw HttpError.badRequest(NO_IDENTIFIER, { identifier: NO_IDENTIFIER });

      if (!otpChecksPerIp.attempt(clientIp(request))) throw new HttpError(429, TOO_MANY);

      if (purposeOf(body.purpose) === "reset") {
        const resetToken = await this.service.resetTokenFromOtp(identifier, code);
        return this.ok({ message: "Code confirmed. Choose a new password.", data: { resetToken } });
      }

      const { user, token } = await this.service.signInWithOtp(identifier, code);
      return new Response(JSON.stringify({ ok: true, message: "Signed in successfully.", data: user }), {
        status: 200,
        headers: { "Content-Type": "application/json", "Set-Cookie": buildSessionCookieHeader(token) },
      });
    });
  }

  /**
   * POST /api/auth/sign-out
   * Clears the session cookie.
   */
  async signOut(_request: Request): Promise<Response> {
    return this.handle(async () => {
      const clearCookie = buildClearSessionCookieHeader();
      return new Response(
        JSON.stringify({
          ok: true,
          message: "Signed out successfully.",
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Set-Cookie": clearCookie,
          },
        }
      );
    });
  }

  /**
   * GET /api/auth/me
   * Returns current authenticated user based on session cookie.
   */
  async me(request: Request): Promise<Response> {
    return this.handle(async () => {
      const cookieHeader = request.headers.get("cookie");
      const cookies = parseCookieHeader(cookieHeader);
      const token = cookies[SESSION_COOKIE_NAME];

      if (!token) {
        throw HttpError.unauthorized("Authentication required.");
      }

      const session = await verifySessionToken(token);
      if (!session) {
        throw HttpError.unauthorized("Session expired or invalid.");
      }

      const user = await this.service.getProfile(session.user.id);
      return this.ok({ data: user });
    });
  }

  /**
   * POST /api/auth/forgot-password
   * Emails a reset link if the email / member ID / mobile matches an active account. The answer
   * is the same either way, and the work runs after the response so its timing gives nothing away.
   */
  async forgotPassword(request: Request): Promise<Response> {
    return this.handle(async () => {
      const body = await this.readJson(request);
      const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
      if (!identifier) {
        throw HttpError.badRequest("Please enter your Member ID, User ID, Email ID, or Mobile number.", {
          identifier: "Please enter your Member ID, User ID, Email ID, or Mobile number.",
        });
      }

      // Same for every identifier, so a broken mailbox fails visibly without revealing who is a member.
      await Mailer.ensureReady();

      const baseUrl = this.baseUrl(request);
      after(() =>
        this.service.requestPasswordReset(identifier, baseUrl).catch((error) => {
          console.error("Password reset email failed:", error);
        })
      );

      return this.ok({
        message: "If an account matches those details, we have emailed a link to reset your password.",
      });
    });
  }

  /**
   * POST /api/auth/reset-password
   * Sets a new password from the token in a reset link.
   */
  async resetPassword(request: Request): Promise<Response> {
    return this.handle(async () => {
      const body = await this.readJson(request);
      const token = typeof body.token === "string" ? body.token.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      await this.service.resetPassword(token, password);
      return this.ok({ message: "Your password has been changed. You can now sign in with it." });
    });
  }

  /**
   * POST /api/auth/seed
   * Populates default demo members if empty.
   */
  async seed(_request: Request): Promise<Response> {
    return this.handle(async () => {
      const seeded = await this.service.seedDemoUsers();
      return this.ok({
        message: "Demo users checked/seeded successfully.",
        data: seeded,
      });
    });
  }
}

export const userRepository = new UserRepository();
export const userService = new UserService(userRepository, new PasswordResetRepository(), new LoginCodeRepository());
export const userController = new UserController(userService);

