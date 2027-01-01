import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const SESSION_JWT = "better-auth.session_data";

test("reissues the session JWT during a page visit", async ({
  baseURL,
  context,
  page,
}) => {
  const signUp = await context.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: {
      email: `${randomUUID()}@example.com`,
      password: randomUUID(),
      name: "Test",
    },
  });
  expect(signUp.ok()).toBe(true);
  await context.clearCookies({ name: SESSION_JWT });

  const response = await page.goto("/");

  const names = (await context.cookies()).map(({ name }) => name);
  expect(names).toContain(SESSION_JWT);
  // A shared cache must never store one visitor's session cookies.
  expect(await response!.headerValue("cache-control")).toBe(
    "private, no-store",
  );
});

test("refuses a signed-in request from another origin", async ({
  context,
  baseURL,
}) => {
  await context.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: {
      email: `${randomUUID()}@example.com`,
      password: randomUUID(),
      name: "Test",
    },
  });

  const response = await context.request.post("/api/auth/sign-out", {
    headers: { origin: "https://evil.example" },
    data: {},
  });

  expect(response.status()).toBe(403);
});
