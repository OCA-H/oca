import "server-only";
import crypto from "node:crypto";
import { HttpError } from "./httpError";

// One-time sign-in codes by SMS, through Twilio Verify (see .env.example). Twilio makes the code,
// sends it, expires it (10 minutes) and stops checking after 5 wrong tries, so no code is stored here.
// With every TWILIO_* setting empty, development prints each code to the server terminal instead,
// so the flows can be tested before a Twilio account is set up. Partly filled settings, and
// production without them, are errors.

const REQUIRED_SETTINGS = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"] as const;

const DEV_CODE_TTL_MS = 10 * 60 * 1000;
const DEV_MAX_CHECKS = 5;

// `next dev` re-runs modules on every edit; keep terminal codes across reloads.
const cache = globalThis as typeof globalThis & {
  ocaDevOtps?: Map<string, { hash: string; expiresAt: number; checks: number }>;
};
const devCodes = (cache.ocaDevOtps ??= new Map());

const hashCode = (code: string) => crypto.createHash("sha256").update(code).digest("hex");

const unavailable = () => new HttpError(503, "Text messages are not available right now. Please sign in with your password.");

export class Sms {
  /** Development with no Twilio settings at all: codes go to the terminal instead. */
  private static get printsToTerminal() {
    return process.env.NODE_ENV !== "production" && REQUIRED_SETTINGS.every((key) => !process.env[key]);
  }

  /**
   * Throws a 503 unless codes can be sent. Call it before looking anyone up, so a missing setup
   * fails every request the same way and reveals nothing about whose number it is.
   */
  static ensureReady(): void {
    if (this.printsToTerminal) return;
    const missing = REQUIRED_SETTINGS.filter((key) => !process.env[key]);
    if (missing.length > 0) {
      console.error(`SMS unavailable: ${missing.join(", ")} not set (see .env.example).`);
      throw unavailable();
    }
  }

  /** Texts a new code to an E.164 number ("+919810012345"), replacing any code sent before. */
  static async sendCode(to: string): Promise<void> {
    if (this.printsToTerminal) {
      const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
      devCodes.set(to, { hash: hashCode(code), expiresAt: Date.now() + DEV_CODE_TTL_MS, checks: 0 });
      console.log(`\n[sms] Code for ${to}: ${code} (development only; set TWILIO_* to send real texts)\n`);
      return;
    }

    const { ok, status, data } = await this.twilio("/Verifications", { To: to, Channel: "sms" });
    if (!ok) throw new Error(`Twilio Verify send failed (${status}): ${data?.code} ${data?.message}`);
  }

  /** True when the code is the one last sent to the number and still usable. A right code works once. */
  static async checkCode(to: string, code: string): Promise<boolean> {
    if (this.printsToTerminal) {
      const entry = devCodes.get(to);
      if (!entry || entry.expiresAt < Date.now() || entry.checks >= DEV_MAX_CHECKS) return false;
      entry.checks += 1;
      if (entry.hash !== hashCode(code)) return false;
      devCodes.delete(to);
      return true;
    }

    const { ok, status, data } = await this.twilio("/VerificationCheck", { To: to, Code: code });
    // 404: no code waiting for this number (never sent, expired, already used, or too many tries).
    if (status === 404) return false;
    // 429: Twilio's own limit on checks for this number.
    if (status === 429) throw new HttpError(429, "Too many attempts. Please wait a few minutes and request a new code.");
    if (!ok) {
      console.error(`Twilio Verify check failed (${status}): ${data?.code} ${data?.message}`);
      throw unavailable();
    }
    return data?.status === "approved";
  }

  private static async twilio(path: string, body: Record<string, string>) {
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    const token = process.env.TWILIO_AUTH_TOKEN!;
    const service = process.env.TWILIO_VERIFY_SERVICE_SID!;
    const res = await fetch(`https://verify.twilio.com/v2/Services/${service}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(body),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as { status?: string; code?: number; message?: string } | null;
    return { ok: res.ok, status: res.status, data };
  }
}
