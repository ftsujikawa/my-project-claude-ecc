import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

const SIGN_IN_PATH = "/sign-in";

export interface CurrentSession {
  user: { id: string; name: string; email: string };
}

interface SessionOptions {
  /** Ignore the JWT, so a revoked session is refused immediately. */
  checkDatabase?: boolean;
}

/**
 * Next.js prints uncaught errors with their causes, and here those contain the
 * session token. Better Auth has already logged the details without it.
 */
async function findSession(requestHeaders: Headers, checkDatabase: boolean) {
  try {
    return await auth.api.getSession({
      headers: requestHeaders,
      query: { disableCookieCache: checkDatabase },
    });
  } catch {
    throw new Error("Session lookup failed");
  }
}

/** For API routes, which answer 401 when this returns null. */
export async function getCurrentSession({
  checkDatabase = false,
}: SessionOptions = {}): Promise<CurrentSession | null> {
  const session = await findSession(await headers(), checkDatabase);
  if (!session) return null;

  // The full session also holds its token and IP address. Keep those here.
  const { id, name, email } = session.user;
  return { user: { id, name, email } };
}

/** For pages. A revoked session may still pass until its JWT expires. */
export async function requireSession(
  options?: SessionOptions,
): Promise<CurrentSession> {
  return (await getCurrentSession(options)) ?? redirect(SIGN_IN_PATH);
}

/** For pages that lead to sensitive operations. */
export function requireFreshSession(): Promise<CurrentSession> {
  return requireSession({ checkDatabase: true });
}
