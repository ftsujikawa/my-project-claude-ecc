import { expect, signInNewUser, test } from "./fixtures";

const SESSION_JWT = "better-auth.session_data";

test("reissues the session JWT during a page visit", async ({
  baseURL,
  context,
  page,
}) => {
  await signInNewUser(context.request, baseURL!);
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
  await signInNewUser(context.request, baseURL!);

  const response = await context.request.post("/api/auth/sign-out", {
    headers: { origin: "https://evil.example" },
    data: {},
  });

  expect(response.status()).toBe(403);
});
