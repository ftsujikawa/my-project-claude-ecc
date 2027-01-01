import { inspect } from "node:util";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/auth/[...all]/route";
import { pool } from "@/db/client";
import {
  cookieHeader,
  newUser,
  postAuth,
  receivedCookies,
  SESSION_TOKEN,
  signInNewUser,
} from "../../test/auth-client";
import { getCurrentSession } from "./session";

const requestHeaders = vi.hoisted(() => ({ current: new Headers() }));
vi.mock("next/headers", () => ({
  headers: async () => requestHeaders.current,
}));

const BASE_URL = process.env.BETTER_AUTH_URL!;
const SERVER_ERROR = 500;

const logged = () =>
  inspect(vi.mocked(console.error).mock.calls, { depth: null });

function breakDatabase() {
  const refused = Object.assign(new Error("down"), { code: "ECONNREFUSED" });
  vi.spyOn(pool, "query").mockRejectedValue(refused as never);
  vi.spyOn(pool, "connect").mockRejectedValue(refused as never);
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => pool.end());

test.each(["/sign-in/email", "/sign-up/email", "/request-password-reset"])(
  "%s logs a database failure without the email",
  async (path) => {
    const { email, name, password } = newUser();
    breakDatabase();

    const response = await POST(
      new Request(`${BASE_URL}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE_URL },
        body: JSON.stringify({ email, name, password }),
      }),
    );

    expect(response.status).toBe(SERVER_ERROR);
    expect(await response.text()).toBe("");
    expect(logged()).toContain("ECONNREFUSED");
    expect(logged()).not.toContain(email);
  },
);

test("a failed session lookup does not pass the token on to Next.js", async () => {
  const { cookies } = await signInNewUser();
  const signedToken = cookies[SESSION_TOKEN];
  const [token] = decodeURIComponent(signedToken).split(".");
  requestHeaders.current = new Headers({
    cookie: cookieHeader({ [SESSION_TOKEN]: signedToken }),
  });
  breakDatabase();

  const error = await getCurrentSession().catch((reason: unknown) => reason);

  // Next.js prints errors from pages and API routes in full.
  expect(error).toBeInstanceOf(Error);
  expect(inspect(error, { depth: null })).not.toContain(token);
  expect(logged()).toContain("ECONNREFUSED");
  expect(logged()).not.toContain(token);
});

test("signing out works and is logged when the session cannot be deleted", async () => {
  const { cookies } = await signInNewUser();
  const [token] = decodeURIComponent(cookies[SESSION_TOKEN]).split(".");
  const query = pool.query.bind(pool) as (...args: unknown[]) => unknown;
  vi.spyOn(pool, "query").mockImplementation(((...args: unknown[]) =>
    inspect(args[0]).includes("delete from")
      ? Promise.reject(new Error("down"))
      : query(...args)) as never);

  const response = await postAuth("/sign-out", {}, cookies);

  expect(response.status).toBe(200);
  expect(receivedCookies(response.headers)).toEqual({});
  expect(logged()).toContain("Failed to delete session from database");
  expect(logged()).not.toContain(token);
});
