import { cookies } from 'next/headers';
import { sessionCookieName, verifyToken } from '@/lib/auth';
import type { PortalKind, SessionUser } from '@/types/school';

/**
 * Reads and verifies the server-side session cookie for App Router Server Components.
 */
export async function getServerSessionUser(
  portal: PortalKind = 'school'
): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName(portal))?.value || '';
  return verifyToken(token);
}
