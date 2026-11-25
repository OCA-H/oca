import 'server-only';
import { headers } from 'next/headers';

/**
 * The signed-in member and the site's address, for the server-rendered order pages. proxy.ts signs
 * members in before they reach /sv pages and sets x-user-id from the verified session (it removes
 * any x-user-id a caller sent), so it can be trusted here.
 */
export async function orderPageContext(): Promise<{ userId: number | null; baseUrl: string }> {
  const h = await headers();
  const userId = Number(h.get('x-user-id'));
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  const baseUrl = (process.env.APP_URL || `${proto}://${host}`).replace(/\/$/, '');
  return { userId: Number.isInteger(userId) && userId > 0 ? userId : null, baseUrl };
}
