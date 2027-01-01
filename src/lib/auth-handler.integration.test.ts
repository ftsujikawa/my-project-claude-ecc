import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, test } from "vitest";
import { GET, POST } from "@/app/api/auth/[...all]/route";
import { pool } from "@/db/client";
import { user } from "@/db/schema";
import { newUser, signInNewUser } from "../../test/auth-client";
import { receiveMails } from "../../test/mailbox";
import { race } from "../../test/row-lock";

const BASE_URL = process.env.BETTER_AUTH_URL!;
const MIN_DURATION_MS = 500;
// Timers may fire slightly early.
const TOLERANCE_MS = 5;

const send = (path: string, contentType: string, body: string) =>
  POST(
    new Request(`${BASE_URL}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": contentType, origin: BASE_URL },
      body,
    }),
  );

const postJson = (path: string, body: object) =>
  send(path, "application/json", JSON.stringify(body));

const postForm = (path: string, body: object) =>
  send(
    path,
    "application/x-www-form-urlencoded",
    new URLSearchParams(Object.entries(body)).toString(),
  );

async function duration(run: () => Promise<Response>): Promise<number> {
  const start = performance.now();
  expect((await run()).status).toBe(200);
  return performance.now() - start;
}

afterAll(() => pool.end());

test.each([
  ["JSON", postJson],
  ["form", postForm],
])("a %s sign-up that loses a race answers as usual", async (_type, post) => {
  const taken = newUser();

  const response = await race({
    // Uncommitted, so the request still believes that the email is free.
    lock: (tx) =>
      tx
        .insert(user)
        .values({ id: randomUUID(), name: "First", email: taken.email }),
    request: () => post("/sign-up/email", taken),
    meanwhile: async () => undefined,
  });

  const usual = await post("/sign-up/email", newUser());
  expect(response.status).toBe(200);
  expect([...response.headers]).toEqual([...usual.headers]);
  const body = await response.json();
  const usualBody = await usual.json();
  expect(Object.keys(body.user)).toEqual(Object.keys(usualBody.user));
  expect(body.user.name).toBe(taken.name);
  const [notice] = await receiveMails(taken.email, 1);
  expect(notice).toContain("すでに登録されています");
});

describe("response times do not depend on whether an email is registered", () => {
  test.each(["/sign-up/email", "/request-password-reset"])(
    "%s",
    async (path) => {
      const known = await signInNewUser();

      for (const { email, name, password } of [known, newUser()]) {
        const body = { email, name, password };
        expect(await duration(() => postJson(path, body))).toBeGreaterThan(
          MIN_DURATION_MS - TOLERANCE_MS,
        );
      }
    },
  );
});

// Better Auth fails on a lone surrogate only after looking the email up.
test.each([
  ["/sign-up/email", "callbackURL"],
  ["/sign-in/email", "callbackURL"],
  ["/request-password-reset", "redirectTo"],
])("%s refuses a broken %s for every email alike", async (path, name) => {
  const known = await signInNewUser();
  const unconfirmed = newUser();
  await postJson("/sign-up/email", unconfirmed);

  for (const account of [known, unconfirmed, newUser()]) {
    const { email, password } = account;
    const body = { email, password, name: "Test", [name]: "/\ud800" };
    expect((await postJson(path, body)).status).toBe(400);
  }
});

test.each(["/verify-password", "/list-sessions", "/unknown"])(
  "does not serve %s, which the app does not use",
  async (path) => {
    const url = `${BASE_URL}/api/auth${path}`;

    expect((await postJson(path, {})).status).toBe(404);
    expect((await GET(new Request(url))).status).toBe(404);
  },
);

test.each(["/sign-in/email", "/sign-up/email"])(
  "%s refuses an oversized body",
  async (path) => {
    const body = { ...newUser(), name: "a".repeat(20_000) };

    expect((await postJson(path, body)).status).toBe(413);
  },
);
