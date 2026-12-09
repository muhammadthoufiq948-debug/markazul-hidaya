import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifyToken } from '@/lib/auth';
import type { SessionUser } from '@/types/school';

/**
 * Reads and verifies the server-side session cookie for App Router Server Components.
 */
export async function getServerSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value || '';
  return verifyToken(token);
}
