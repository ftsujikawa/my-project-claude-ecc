import { expect, newUser, signInNewUser, test } from "./fixtures";

const ATTACKER = "https://evil.example";

const FOREIGN_HEADERS: Record<string, string>[] = [
  { origin: ATTACKER },
  { referer: `${ATTACKER}/` },
  {},
];

// Tests with NODE_ENV=test cannot cover this: Better Auth skips its checks.
for (const headers of FOREIGN_HEADERS) {
  test(`refuses changes sent with ${JSON.stringify(headers)}`, async ({
    context,
    baseURL,
  }) => {
    const { password } = await signInNewUser(context.request, baseURL!);
    const newPassword = newUser().password;

    for (const [path, data] of [
      ["/change-password", { currentPassword: password, newPassword }],
      ["/sign-out", {}],
    ] as const) {
      const response = await context.request.post(`/api/auth${path}`, {
        headers,
        data,
      });
      expect(response.status(), path).toBe(403);
    }

    const account = await context.request.get("/api/account");
    expect(account.status()).toBe(200);
  });
}

test("another site cannot sign a visitor in with a form", async ({
  page,
  context,
  baseURL,
}) => {
  const { email, password } = await signInNewUser(context.request, baseURL!);
  await context.clearCookies();
  await page.route(`${ATTACKER}/`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<form method="post" action="${baseURL}/api/auth/sign-in/email">
        <input name="email" value="${email}"><input name="password" value="${password}">
        <button>送信</button></form>`,
    }),
  );
  await page.goto(`${ATTACKER}/`);

  const [response] = await Promise.all([
    page.waitForResponse((candidate) =>
      candidate.url().endsWith("/sign-in/email"),
    ),
    page.getByRole("button").click(),
  ]);

  expect(response.status()).toBe(403);
  expect(await response.headerValue("set-cookie")).toBeNull();
});
