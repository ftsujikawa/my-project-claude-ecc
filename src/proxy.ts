import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { contentSecurityPolicy } from "@/lib/content-security-policy";

const CSP_HEADER = "content-security-policy";

/** Next.js reads the nonce from the request and adds it to its scripts. */
function continueWithPolicy(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV);
  const headers = new Headers(request.headers);
  headers.set(CSP_HEADER, policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set(CSP_HEADER, policy);
  return response;
}

/**
 * Sets the security policy, and renews the session JWT on page visits, because
 * Server Components cannot set cookies. This is not access control: pages must
 * check the session themselves.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const response = continueWithPolicy(request);
  if (!getSessionCookie(request)) return response;

  try {
    const { headers } = await auth.api.getSession({
      headers: request.headers,
      returnHeaders: true,
    });
    const cookies = headers.getSetCookie();
    for (const cookie of cookies) {
      response.headers.append("set-cookie", cookie);
    }
    // A shared cache that stored these cookies would sign other visitors in as
    // this user.
    if (cookies.length > 0) {
      response.headers.set("cache-control", "private, no-store");
    }
  } catch (error) {
    console.error(
      "Session refresh failed:",
      error instanceof Error ? error.message : String(error),
    );
  }
  return response;
}

export const config = {
  // Everything except API routes, Next.js assets, and the favicon.
  matcher: ["/((?!api/|_next/|favicon.ico$).*)"],
};
