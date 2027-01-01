import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, test } from "vitest";
import { pool } from "@/db/client";
import { auth } from "@/lib/auth";
import {
  cookieHeader,
  postAuth,
  readSession,
  receivedCookies,
  SESSION_TOKEN,
  signInNewUser,
} from "../../../test/auth-client";

const validSignUp = () => ({
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
  name: "Test",
});

afterAll(() => pool.end());

// Requests can skip the forms, so the API has to enforce the same limits.
describe("server-side limits", () => {
  test.each([
    ["a long name", { name: "a".repeat(101) }],
    ["a blank name", { name: " " }],
    ["an image", { image: "https://example.com/a.png" }],
    ["a long email", { email: `${randomUUID()}${"a".repeat(207)}@example.com` }],
    ["a short password", { password: "x".repeat(11) }],
  ])("sign-up refuses %s", async (_, override) => {
    const body = { ...validSignUp(), ...override };

    const response = await postAuth("/sign-up/email", body);
    const signIn = await postAuth("/sign-in/email", body);

    expect(response.status).toBe(400);
    expect(signIn.status).toBe(401);
  });

  test("a profile update refuses a long name", async () => {
    const { cookies } = await signInNewUser();

    const update = auth.api.updateUser({
      body: { name: "a".repeat(101) },
      headers: new Headers({ cookie: cookieHeader(cookies) }),
    });

    await expect(update).rejects.toMatchObject({ statusCode: 400 });
  });
});

test("sign-in answers alike for a wrong password and an unknown email", async () => {
  const { email } = await signInNewUser();
  const password = randomUUID();

  const wrongPassword = await postAuth("/sign-in/email", { email, password });
  const unknownEmail = await postAuth("/sign-in/email", {
    email: `${randomUUID()}@example.com`,
    password,
  });

  expect(wrongPassword.status).toBe(401);
  expect(unknownEmail.status).toBe(401);
  expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
});

test("sign-out clears the cookies and ends the database session", async () => {
  const { cookies } = await signInNewUser();

  const response = await postAuth("/sign-out", {}, cookies);

  const expired = response.headers
    .getSetCookie()
    .filter((cookie) => /max-age=0\b/i.test(cookie))
    .map((cookie) => cookie.split("=")[0]);
  expect(expired).toEqual(expect.arrayContaining(Object.keys(cookies)));
  expect(receivedCookies(response.headers)).toEqual({});
  const replayed = await readSession({
    [SESSION_TOKEN]: cookies[SESSION_TOKEN],
  });
  expect(replayed.response).toBeNull();
});
