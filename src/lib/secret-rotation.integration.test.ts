import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { pool } from "@/db/client";
import {
  cookieHeader,
  newUser,
  postAuth,
  SESSION_TOKEN,
  signInNewUser,
  signUp,
} from "../../test/auth-client";
import { linkIn, receiveMails } from "../../test/mailbox";

type Auth = typeof import("./auth").auth;

// The same app and database, restarted with another BETTER_AUTH_SECRET.
let restarted: Auth;
let restartedPool: typeof pool;

beforeAll(async () => {
  vi.resetModules();
  vi.stubEnv("BETTER_AUTH_SECRET", randomUUID());
  restarted = (await import("./auth")).auth;
  restartedPool = (await import("@/db/client")).pool;
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await Promise.all([pool.end(), restartedPool.end()]);
});

async function openAfterRestart(link: string): Promise<string | null> {
  const response = await restarted.handler(new Request(link));
  return response.headers.get("location");
}

test("signs everyone out at once, including unexpired JWTs", async () => {
  const { cookies } = await signInNewUser();
  const tokenOnly = { [SESSION_TOKEN]: cookies[SESSION_TOKEN] };

  for (const old of [cookies, tokenOnly]) {
    const headers = new Headers({ cookie: cookieHeader(old) });
    expect(await restarted.api.getSession({ headers })).toBeNull();
  }
});

test("keeps passwords working", async () => {
  const { email, password } = await signInNewUser();

  const session = await restarted.api.signInEmail({
    body: { email, password },
  });

  expect(session.user.email).toBe(email);
});

test("cancels confirmation links", async () => {
  const user = newUser();
  await signUp(user);
  const [mail] = await receiveMails(user.email, 1);

  expect(await openAfterRestart(linkIn(mail))).toContain("error=INVALID_TOKEN");
});

test("keeps password reset links, which are not signed", async () => {
  const { email } = await signInNewUser();
  await postAuth("/request-password-reset", { email });
  const [mail] = await receiveMails(email, 2);

  expect(await openAfterRestart(linkIn(mail))).toContain("token=");
});
