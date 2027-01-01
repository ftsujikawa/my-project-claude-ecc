import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

/**
 * Renews the session JWT on page visits, because Server Components cannot set
 * cookies. This is not access control: pages must check the session themselves.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const response = NextResponse.next();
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
    // Prerendered pages are publicly cacheable by default. A shared cache that
    // stored these cookies would sign other visitors in as this user.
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
