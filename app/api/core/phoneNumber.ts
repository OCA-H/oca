import "server-only";
import { parsePhoneNumberFromString, type CountryCallingCode } from "libphonenumber-js/min";

/** Indian numbers have always been saved without +91, so a bare number with no country code is Indian. */
const DEFAULT_CALLING_CODE = "91";

export interface ParsedPhone {
  /** "+919810012345": what Twilio sends to. */
  e164: string;
  /** "9810012345": the number without its country code. */
  national: string;
  /** "91". */
  callingCode: string;
}

/**
 * A typed or saved number in one form. `number` may already start with "+"; otherwise it is read
 * under `callingCode` ("+44" or "44"). Null when it cannot be a real number.
 */
export function parsePhone(number: string, callingCode: string = DEFAULT_CALLING_CODE): ParsedPhone | null {
  const raw = number.trim();
  if (!raw) return null;
  const code = callingCode.replace(/\D/g, "") || DEFAULT_CALLING_CODE;
  const phone = raw.startsWith("+")
    ? parsePhoneNumberFromString(raw)
    : parsePhoneNumberFromString(raw, { defaultCallingCode: code as CountryCallingCode });
  if (!phone || !phone.isValid()) return null;
  return { e164: phone.number, national: phone.nationalNumber, callingCode: phone.countryCallingCode };
}

/**
 * A member's saved mobile, in one form. Saved numbers are either "+44 20 7946 0958" (code
 * included) or bare national digits, whose country code is in metadata.countryCode (members
 * from the old site and approved applications), else India.
 */
export function memberPhone(user: { mobile: string | null; metadata: Record<string, unknown> | null }): ParsedPhone | null {
  if (!user.mobile) return null;
  const saved = typeof user.metadata?.countryCode === "string" ? user.metadata.countryCode : DEFAULT_CALLING_CODE;
  return parsePhone(user.mobile, saved);
}

