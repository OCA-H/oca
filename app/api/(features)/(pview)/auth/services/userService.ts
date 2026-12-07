import "server-only";
import crypto from "node:crypto";
import { HttpError } from "@/app/api/core/httpError";
import { Mailer } from "@/app/api/core/mailer";
import { getContactDetails } from "@/app/api/(features)/(pview)/site/services/siteContentService";
import { UserRepository } from "../repository/userRepository";
import { PasswordResetRepository } from "../repository/passwordResetRepository";
import { LoginCodeRepository } from "../repository/loginCodeRepository";
import type { User, SafeUser } from "../schema/userSchema";
import { passwordResetEmail } from "./passwordResetEmail";
import { loginCodeEmail } from "./loginCodeEmail";
import { verifyPassword, hashPassword, createSessionToken, type SessionUser, type SignInMethod } from "@/app/api/core/auth";

const RESET_LINK_TTL_MINUTES = 30;
/** Stops the form being used to flood a member's inbox. */
const RESET_EMAIL_COOLDOWN_SECONDS = 60;
const MIN_PASSWORD_LENGTH = 8;
/**
 * The demo members have passwords written in this repository (one is an admin), so they are
 * only ever created in development. A production database never gets them, even when empty.
 */
const CAN_SEED_DEMO_USERS = process.env.NODE_ENV !== "production";

/** What an emailed one-time code is used for. */
export type OtpPurpose = "sign-in" | "reset";

const OTP_TTL_MINUTES = 10;
/** Wrong tries before a code stops working and a new one must be requested. */
const OTP_MAX_ATTEMPTS = 5;
/** Stops the form being used to flood a member's inbox. */
const OTP_RESEND_COOLDOWN_SECONDS = 30;
const WRONG_CODE = "That code is incorrect or has expired. Please check it, or request a new one.";

const hashResetToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
/** "prince.raj@oyela.in" → "pr••••••@oyela.in": enough to recognise, not enough to copy. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const shown = local.slice(0, Math.min(2, Math.max(1, local.length - 1)));
  return `${shown}${"•".repeat(Math.max(3, local.length - shown.length))}@${domain}`;
}

/** Salted with the user id, so the same 6 digits hash differently for every member. */
const hashOtp = (userId: number, code: string) => crypto.createHash("sha256").update(`${userId}:${code}`).digest("hex");

export function toSafeUser(user: User): SafeUser {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, passwordSalt, ...safe } = user;
  return safe;
}

/** Works out which of the member's identifiers matched what they typed at sign-in. */
export function signInMethodFor(user: User, identifier: string): SignInMethod {
  const clean = identifier.trim();
  if (user.email && clean.toLowerCase() === user.email.toLowerCase()) return "email";
  if (user.username && clean.toLowerCase() === user.username) return "username";
  if (user.mobile && clean === user.mobile) return "mobile";
  return "memberId";
}

export function toSessionUser(user: User, signInMethod?: SignInMethod): SessionUser {
  return {
    id: user.id,
    memberId: user.memberId,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    batchYear: user.batchYear,
    house: user.house,
    membershipType: user.membershipType,
    ...(signInMethod && { signInMethod }),
  };
}

export class UserService {
  constructor(
    private readonly repository: UserRepository,
    private readonly resets: PasswordResetRepository,
    private readonly codes: LoginCodeRepository
  ) {}

  /**
   * Authenticates user with memberId/email/mobile and password.
   * Automatically initializes demo seed data if DB table is currently empty.
   */
  async signIn(identifier: string, pass: string): Promise<{ user: SafeUser; token: string }> {
    const trimmedId = identifier?.trim();
    if (!trimmedId) {
      throw HttpError.badRequest("Please enter your Member ID, User ID, Email ID, or Mobile number.");
    }
    if (!pass) {
      throw HttpError.badRequest("Please enter your password.");
    }

    // In development, seed demo users if the table is empty so sign-in works immediately
    if (CAN_SEED_DEMO_USERS && (await this.repository.count()) === 0) {
      await this.repository.seedDefaultUsers();
    }

    const user = await this.repository.findByIdentifier(trimmedId);
    if (!user) {
      throw HttpError.unauthorized("Invalid Member ID/User ID/Email/Mobile or Password.");
    }

    if (user.status === "pending") {
      throw HttpError.forbidden("Your membership is awaiting verification by the OCA Secretariat. We will email you once it is approved.");
    }
    if (user.status !== "active") {
      throw HttpError.forbidden("Your account is currently inactive. Please contact the OCA Secretariat.");
    }

    const isValid = verifyPassword(pass, user.passwordHash, user.passwordSalt);
    if (!isValid) {
      throw HttpError.unauthorized("Invalid Member ID/User ID/Email/Mobile or Password.");
    }

    // Update last login timestamp asynchronously
    await this.repository.updateLastLogin(user.id);

    const sessionUser = toSessionUser(user, signInMethodFor(user, trimmedId));
    const token = await createSessionToken(sessionUser);

    return {
      user: toSafeUser(user),
      token,
    };
  }

  /**
   * The member a one-time code would go to: the active account matching the member ID, user ID,
   * email or mobile, with an email on file. Throws with a message the form can show otherwise.
   */
  async findOtpRecipient(identifier: string): Promise<User & { email: string }> {
    if (CAN_SEED_DEMO_USERS && (await this.repository.count()) === 0) {
      await this.repository.seedDefaultUsers();
    }
    const user = await this.repository.findByIdentifier(identifier);
    if (!user) throw HttpError.notFound("No member account matches these details.");
    if (user.status === "pending") {
      throw HttpError.forbidden("Your membership is awaiting verification by the OCA Secretariat. We will email you once it is approved.");
    }
    if (user.status !== "active") {
      throw HttpError.forbidden("Your account is currently inactive. Please contact the OCA Secretariat.");
    }
    if (!user.email) {
      throw HttpError.badRequest("This account has no email address. Please sign in with your password or contact the OCA Secretariat.");
    }
    return user as User & { email: string };
  }

  /** Emails a one-time code to the member, unless one was sent moments ago. */
  async sendOtp(user: User & { email: string }, purpose: OtpPurpose, baseUrl: string): Promise<void> {
    const latest = await this.codes.findLatestForUser(user.id);
    if (latest && Date.now() - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_SECONDS * 1000) return;

    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
    await this.codes.createForUser(user.id, hashOtp(user.id, code), new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000));
    // Never copied to the Email settings CC list: anyone holding this code can sign in.
    await Mailer.send(
      loginCodeEmail({
        to: user.email,
        name: user.fullName,
        code,
        purpose,
        expiresInMinutes: OTP_TTL_MINUTES,
        baseUrl,
        contact: await getContactDetails(),
      })
    );
  }

  /** Checks an emailed code and returns the member it was sent to. The code works once. */
  private async verifyOtp(identifier: string, code: string): Promise<User> {
    if (!/^\d{6}$/.test(code)) throw HttpError.badRequest(WRONG_CODE, { code: WRONG_CODE });

    const user = await this.repository.findByIdentifier(identifier);
    const open = user ? await this.codes.findOpenForUser(user.id) : null;
    if (!user || !open) throw HttpError.unauthorized(WRONG_CODE);

    const expected = Buffer.from(open.codeHash, "hex");
    const given = Buffer.from(hashOtp(user.id, code), "hex");
    if (!crypto.timingSafeEqual(expected, given)) {
      await this.codes.recordWrongAttempt(open, OTP_MAX_ATTEMPTS);
      throw HttpError.unauthorized(WRONG_CODE);
    }
    if (!(await this.codes.consume(open))) throw HttpError.unauthorized(WRONG_CODE);

    // The code proves the inbox is theirs, so from here it is safe to say what is wrong.
    if (user.status === "pending") {
      throw HttpError.forbidden("Your membership is awaiting verification by the OCA Secretariat. We will email you once it is approved.");
    }
    if (user.status !== "active") {
      throw HttpError.forbidden("Your account is currently inactive. Please contact the OCA Secretariat.");
    }
    return user;
  }

  /** Signs in with an emailed code instead of a password. */
  async signInWithOtp(identifier: string, code: string): Promise<{ user: SafeUser; token: string }> {
    const user = await this.verifyOtp(identifier, code);
    await this.repository.updateLastLogin(user.id);
    // "email": the profile then keeps the email fixed, as it is what proved who they are.
    const token = await createSessionToken(toSessionUser(user, "email"));
    return { user: toSafeUser(user), token };
  }

  /**
   * Swaps an emailed code for a password reset token, the same kind an emailed link carries, so the
   * member sets their new password on the usual reset page.
   */
  async resetTokenFromOtp(identifier: string, code: string): Promise<string> {
    const user = await this.verifyOtp(identifier, code);
    const token = crypto.randomBytes(32).toString("hex");
    await this.resets.createForUser(
      user.id,
      hashResetToken(token),
      new Date(Date.now() + RESET_LINK_TTL_MINUTES * 60 * 1000)
    );
    return token;
  }

  async getProfile(userId: number): Promise<SafeUser> {
    const user = await this.repository.findById(userId);
    if (!user) {
      throw HttpError.notFound("User not found.");
    }
    return toSafeUser(user);
  }

  /**
   * Emails a one-time reset link to the account matching the email, member ID or mobile.
   * Does nothing, silently, for unknown or inactive accounts, so callers can always answer the
   * same way and the form cannot be used to discover who is a member. Members with no email on
   * file (some imported from the old site) cannot get a link; the Secretariat resets those.
   */
  async requestPasswordReset(identifier: string, baseUrl: string): Promise<void> {
    const user = await this.repository.findByIdentifier(identifier);
    if (!user || user.status !== "active" || !user.email) return;

    const latest = await this.resets.findLatestForUser(user.id);
    if (latest && Date.now() - latest.createdAt.getTime() < RESET_EMAIL_COOLDOWN_SECONDS * 1000) return;

    const token = crypto.randomBytes(32).toString("hex");
    await this.resets.createForUser(
      user.id,
      hashResetToken(token),
      new Date(Date.now() + RESET_LINK_TTL_MINUTES * 60 * 1000)
    );

    const resetUrl = `${baseUrl}/member-signin/reset-password?token=${token}`;
    // Never copied to the Email settings CC list: anyone holding this link can set the password.
    await Mailer.send(
      passwordResetEmail({
        to: user.email,
        name: user.fullName,
        resetUrl,
        expiresInMinutes: RESET_LINK_TTL_MINUTES,
        baseUrl,
        contact: await getContactDetails(),
      })
    );
  }

  /** Sets a new password from a reset link. The link stops working once used. */
  async resetPassword(token: string, password: string): Promise<void> {
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw HttpError.badRequest("Some details need fixing.", {
        password: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    }

    const invalidLink = HttpError.badRequest("This reset link is invalid or has expired. Please request a new one.");
    if (!/^[0-9a-f]{64}$/.test(token)) throw invalidLink;

    const reset = await this.resets.findUsable(hashResetToken(token));
    if (!reset) throw invalidLink;

    const { hash, salt } = hashPassword(password);
    if (!(await this.resets.consume(reset, hash, salt))) throw invalidLink;
  }

  async seedDemoUsers(): Promise<SafeUser[]> {
    if (!CAN_SEED_DEMO_USERS) throw HttpError.notFound("Not found.");
    const seeded = await this.repository.seedDefaultUsers();
    return seeded.map(toSafeUser);
  }
}
