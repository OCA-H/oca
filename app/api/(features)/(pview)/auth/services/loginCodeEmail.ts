import "server-only";
import type { MailMessage } from "@/app/api/core/mailer";
import type { ContactDetailsContent } from "@/app/api/(features)/(pview)/site/schema/sectionSpecs";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The one-time code email: table layout and inline styles, because email clients ignore most CSS. */
export function loginCodeEmail(params: {
  to: string;
  name: string;
  code: string;
  purpose: "sign-in" | "reset";
  expiresInMinutes: number;
  baseUrl: string;
  contact: ContactDetailsContent;
}): MailMessage {
  const { to, code, purpose, expiresInMinutes, baseUrl, contact } = params;
  const name = escapeHtml(params.name);
  const action = purpose === "reset" ? "reset your password" : "sign in";
  const heading = purpose === "reset" ? "Your password reset code" : "Your sign-in code";

  const text = `Dear ${params.name},

Your code to ${action} to your Old Columbans Association account is:

${code}

It works once and expires in ${expiresInMinutes} minutes. Never share it with anyone; the Secretariat will never ask for it.

If you did not ask for this code, you can ignore this email.

${contact.name}
${contact.email} · ${contact.phone}`;

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#F5F8F5;font-family:Inter,-apple-system,Segoe UI,Arial,sans-serif;color:#12251A;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F8F5;padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #D8E4DA;border-radius:16px;overflow:hidden;">
      <tr><td style="background:#0F5E2D;padding:26px 32px;">
        <img src="${escapeHtml(baseUrl)}/images/oca-crest.png" width="44" height="44" alt="" style="vertical-align:middle;margin-right:12px;">
        <span style="vertical-align:middle;color:#FFFFFF;font-size:18px;font-weight:700;">Old Columbans Association</span>
      </td></tr>
      <tr><td style="padding:32px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#14803C;">One-time code</p>
        <h1 style="margin:0 0 18px;font-size:22px;line-height:1.3;color:#0F5E2D;">${heading}</h1>
        <p style="margin:0 0 14px;font-size:15px;line-height:1.65;">Dear ${name},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#5A6B60;">Enter this code to ${action}:</p>
        <p style="margin:0 0 24px;font-size:32px;font-weight:700;letter-spacing:.3em;color:#0F5E2D;font-family:Menlo,Consolas,monospace;">${code}</p>
        <p style="margin:0;padding:14px 16px;background:#FBF4E3;border-left:3px solid #C9A227;font-size:13.5px;line-height:1.6;color:#5A6B60;">This code works once and expires in <b style="color:#12251A;">${expiresInMinutes} minutes</b>. Never share it &mdash; the Secretariat will never ask for it. If you did not ask for a code, ignore this email.</p>
      </td></tr>
      <tr><td style="padding:18px 32px;border-top:1px solid #D8E4DA;font-size:12.5px;line-height:1.6;color:#5A6B60;">
        ${escapeHtml(contact.name)} &middot; <a href="mailto:${escapeHtml(contact.email)}" style="color:#14803C;">${escapeHtml(contact.email)}</a> &middot; ${escapeHtml(contact.phone)}<br>
        ${escapeHtml(contact.address)}
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;

  return { to, subject: `${code} is your Old Columbans Association ${purpose === "reset" ? "reset" : "sign-in"} code`, text, html };
}
