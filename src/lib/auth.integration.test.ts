import { createHmac } from "node:crypto";
import { inspect } from "node:util";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import { db, pool } from "@/db/client";
import { session, user } from "@/db/schema";
import {
  type Cookies,
  readSession,
  receivedCookies,
  SESSION_JWT,
  SESSION_TOKEN,
  signInNewUser,
} from "../../test/auth-client";

const JWT_LIFETIME_SECONDS = 5 * 60;
const SESSION_LIFETIME_SECONDS = 7 * 24 * 60 * 60;

const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const decode = (part: string) =>
  JSON.parse(Buffer.from(part, "base64url").toString());

async function revokeSessions(email: string): Promise<void> {
  const [{ id }] = await db.select().from(user).where(eq(user.email, email));
  await db.delete(session).where(eq(session.userId, id));
}

function withJwt(cookies: Cookies, jwt: string): Cookies {
  return { ...cookies, [SESSION_JWT]: jwt };
}

function withoutJwt(cookies: Cookies): Cookies {
  return { [SESSION_TOKEN]: cookies[SESSION_TOKEN] };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => pool.end());

describe("issuing", () => {
  test("signs a five minute HS256 JWT when a session starts", async () => {
    const { cookies } = await signInNewUser();
    const [header, payload] = cookies[SESSION_JWT].split(".").map((part, i) =>
      i < 2 ? decode(part) : part,
    );

    expect(header.alg).toBe("HS256");
    expect(payload.exp - payload.iat).toBe(JWT_LIFETIME_SECONDS);
  });

  test("sends both cookies as HttpOnly and SameSite=Lax", async () => {
    const { response } = await signInNewUser();
    const find = (name: string) =>
      response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));

    for (const [name, maxAge] of [
      [SESSION_JWT, JWT_LIFETIME_SECONDS],
      [SESSION_TOKEN, SESSION_LIFETIME_SECONDS],
    ] as const) {
      expect(find(name)).toMatch(/httponly/i);
      expect(find(name)).toMatch(/samesite=lax/i);
      expect(find(name)).toMatch(new RegExp(`max-age=${maxAge}(;|$)`, "i"));
    }
  });
});

describe("verifying", () => {
  test("accepts a valid JWT without reading the database", async () => {
    const { email, cookies } = await signInNewUser();
    await revokeSessions(email);

    const { response } = await readSession(cookies);

    expect(response?.user.email).toBe(email);
  });

  test("rejects a revoked session at once when the database is checked", async () => {
    const { email, cookies } = await signInNewUser();
    await revokeSessions(email);

    const { response } = await readSession(cookies, true);

    expect(response).toBeNull();
  });

  // The session is revoked first, so only the JWT could let these through.
  test.each<[string, (jwt: string) => string]>([
    [
      "an altered payload",
      (jwt) => {
        const [header, payload, signature] = jwt.split(".");
        const altered = { ...decode(payload), exp: decode(payload).exp + 60 };
        return [header, encode(altered), signature].join(".");
      },
    ],
    [
      "alg none",
      (jwt) => `${encode({ alg: "none" })}.${jwt.split(".")[1]}.`,
    ],
    [
      "another signing key",
      (jwt) => {
        const signed = jwt.split(".").slice(0, 2).join(".");
        const signature = createHmac("sha256", "y".repeat(32))
          .update(signed)
          .digest("base64url");
        return `${signed}.${signature}`;
      },
    ],
  ])("rejects a JWT with %s", async (_, forge) => {
    const { email, cookies } = await signInNewUser();
    await revokeSessions(email);

    const forged = withJwt(cookies, forge(cookies[SESSION_JWT]));
    const { response } = await readSession(forged);

    expect(response).toBeNull();
  });

  test("ignores a JWT that belongs to another session", async () => {
    const [victim, attacker] = await Promise.all([
      signInNewUser(),
      signInNewUser(),
    ]);

    const { response } = await readSession(
      withJwt(attacker.cookies, victim.cookies[SESSION_JWT]),
    );

    expect(response?.user.email).toBe(attacker.email);
  });

  test("keeps the session token out of logs when the database fails", async () => {
    const { cookies } = await signInNewUser();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(pool, "query").mockImplementation(() => {
      throw new Error("connection lost");
    });

    await expect(readSession(withoutJwt(cookies))).rejects.toThrow();

    const token = decodeURIComponent(cookies[SESSION_TOKEN]).split(".")[0];
    const output = log.mock.calls.map((call) => inspect(call)).join("\n");
    expect(output).toContain("Failed query");
    expect(output).not.toContain(token);
  });

  test("rejects a JWT on its own, without the session token", async () => {
    const { cookies } = await signInNewUser();

    const { response } = await readSession({
      [SESSION_JWT]: cookies[SESSION_JWT],
    });

    expect(response).toBeNull();
  });
});

describe("reissuing", () => {
  test("issues a new JWT while the database session is valid", async () => {
    const { email, cookies } = await signInNewUser();

    const { headers, response } = await readSession(withoutJwt(cookies));

    expect(response?.user.email).toBe(email);
    expect(receivedCookies(headers)[SESSION_JWT]).toBeDefined();
  });

  test("replaces an expired JWT", async () => {
    const { email, cookies } = await signInNewUser();
    vi.useFakeTimers({
      toFake: ["Date"],
      now: Date.now() + (JWT_LIFETIME_SECONDS + 1) * 1000,
    });

    const { headers, response } = await readSession(cookies);

    expect(response?.user.email).toBe(email);
    const reissued = receivedCookies(headers)[SESSION_JWT];
    expect(reissued).toBeDefined();
    expect(reissued).not.toBe(cookies[SESSION_JWT]);
  });

  test("refuses an expired JWT once the session is revoked", async () => {
    const { email, cookies } = await signInNewUser();
    await revokeSessions(email);
    vi.useFakeTimers({
      toFake: ["Date"],
      now: Date.now() + (JWT_LIFETIME_SECONDS + 1) * 1000,
    });

    const { headers, response } = await readSession(cookies);

    expect(response).toBeNull();
    expect(receivedCookies(headers)).toEqual({});
  });

  test.each([
    ["works until the last minute of", -60, true],
    ["ends after", 1, false],
  ])("%s the seven days", async (_case, offsetSeconds, isValid) => {
    const { cookies } = await signInNewUser();
    vi.useFakeTimers({
      toFake: ["Date"],
      now: Date.now() + (SESSION_LIFETIME_SECONDS + offsetSeconds) * 1000,
    });

    const { headers, response } = await readSession(cookies);

    expect(response !== null).toBe(isValid);
    expect(SESSION_JWT in receivedCookies(headers)).toBe(isValid);
  });
});
