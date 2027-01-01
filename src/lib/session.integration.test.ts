import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "@/app/api/account/route";
import { pool, db } from "@/db/client";
import { session, user } from "@/db/schema";
import {
  type Cookies,
  cookieHeader,
  postAuth,
  receivedCookies,
  SESSION_TOKEN,
  signInNewUser,
} from "../../test/auth-client";
import {
  getCurrentSession,
  requireFreshSession,
  requireSession,
} from "./session";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => request.headers }));

const TO_SIGN_IN = { digest: expect.stringContaining("/sign-in") };

function visitWith(cookies: Cookies): void {
  request.headers = new Headers({ cookie: cookieHeader(cookies) });
}

async function signUpAndRevoke() {
  const { email, cookies } = await signInNewUser();
  const [{ id }] = await db.select().from(user).where(eq(user.email, email));
  await db.delete(session).where(eq(session.userId, id));
  return { email, cookies };
}

beforeEach(() => visitWith({}));
afterAll(() => pool.end());

describe("without a session", () => {
  test("pages redirect to the sign-in page", async () => {
    await expect(requireSession()).rejects.toMatchObject(TO_SIGN_IN);
    await expect(requireFreshSession()).rejects.toMatchObject(TO_SIGN_IN);
  });

  test("the account API answers 401 without any data", async () => {
    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      success: false,
      error: "ログインが必要です",
    });
  });

  test("an unsigned session token is refused", async () => {
    visitWith({ [SESSION_TOKEN]: "forged-token" });

    await expect(requireSession()).rejects.toMatchObject(TO_SIGN_IN);
  });
});

describe("with a session", () => {
  test("returns only the user's id, name, and email", async () => {
    const { email, cookies } = await signInNewUser();
    visitWith(cookies);

    const expected = {
      user: { id: expect.any(String), name: "Test", email },
    };
    expect(await requireSession()).toEqual(expected);
    expect(await requireFreshSession()).toEqual(expected);
  });

  test("the account API returns the user and forbids caching", async () => {
    const { email, cookies } = await signInNewUser();
    visitWith(cookies);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      success: true,
      data: { name: "Test", email },
    });
  });
});

describe("with a revoked session whose JWT has not expired", () => {
  test("normal pages still open", async () => {
    const { email, cookies } = await signUpAndRevoke();
    visitWith(cookies);

    expect((await getCurrentSession())?.user.email).toBe(email);
  });

  test.each(["/update-user", "/update-session"])(
    "%s cannot be used to renew the JWT",
    async (path) => {
      const { cookies } = await signUpAndRevoke();

      const response = await postAuth(path, { name: "renewed" }, cookies);

      expect(receivedCookies(response.headers)).toEqual({});
      expect(response.status).toBe(404);
    },
  );

  test("sensitive pages refuse at once", async () => {
    const { cookies } = await signUpAndRevoke();
    visitWith(cookies);

    await expect(requireFreshSession()).rejects.toMatchObject(TO_SIGN_IN);
  });
});
