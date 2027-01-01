import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";

const BASE_URL = process.env.BETTER_AUTH_URL!;
export const SESSION_TOKEN = "better-auth.session_token";
export const SESSION_JWT = "better-auth.session_data";

export type Cookies = Readonly<Record<string, string>>;

export function cookieHeader(cookies: Cookies): string {
  return Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

/** Cookies a browser would keep from this response. */
export function receivedCookies(headers: Headers): Cookies {
  return headers.getSetCookie().reduce<Cookies>((kept, cookie) => {
    const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie)!;
    const others = Object.fromEntries(
      Object.entries(kept).filter(([key]) => key !== name),
    );
    return /max-age=0\b/i.test(cookie) ? others : { ...others, [name]: value };
  }, {});
}

export function postAuth(
  path: string,
  body: unknown,
  cookies: Cookies = {},
): Promise<Response> {
  return auth.handler(
    new Request(`${BASE_URL}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: BASE_URL,
        cookie: cookieHeader(cookies),
      },
      body: JSON.stringify(body),
    }),
  );
}

interface SignedInUser {
  email: string;
  cookies: Cookies;
  response: Response;
}

/** Registers a user, confirms the email directly, and signs in. */
export async function signInNewUser(): Promise<SignedInUser> {
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  await postAuth("/sign-up/email", { email, password, name: "Test" });
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, email));

  const response = await postAuth("/sign-in/email", { email, password });
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status}`);
  return { email, cookies: receivedCookies(response.headers), response };
}

export function readSession(cookies: Cookies, disableCookieCache = false) {
  return auth.api.getSession({
    headers: new Headers({ cookie: cookieHeader(cookies) }),
    query: { disableCookieCache },
    returnHeaders: true,
  });
}
