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

export interface NewUser {
  email: string;
  password: string;
  name: string;
}

export const newUser = (): NewUser => ({
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
  name: "Test",
});

export const signUp = (body: object) => postAuth("/sign-up/email", body);

export const signIn = ({ email, password }: Omit<NewUser, "name">) =>
  postAuth("/sign-in/email", { email, password });

/** Opens a mailed link and returns where it redirects to. */
export async function openLink(link: string): Promise<string | null> {
  const response = await auth.handler(new Request(link));
  return response.headers.get("location");
}

interface SignedInUser extends NewUser {
  cookies: Cookies;
  response: Response;
}

/** Registers a user, confirms the email directly, and signs in. */
export async function signInNewUser(): Promise<SignedInUser> {
  const created = newUser();
  await signUp(created);
  await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, created.email));

  const response = await signIn(created);
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status}`);
  return { ...created, cookies: receivedCookies(response.headers), response };
}

export function readSession(cookies: Cookies, disableCookieCache = false) {
  return auth.api.getSession({
    headers: new Headers({ cookie: cookieHeader(cookies) }),
    query: { disableCookieCache },
    returnHeaders: true,
  });
}
