import { expect, newUser, type Page, test } from "./fixtures";

const SESSION_JWT = "better-auth.session_data";

type User = ReturnType<typeof newUser>;

// Next.js keeps visited pages mounted but hidden, so match visible fields only.
const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

async function signUp(page: Page, user: User, origin: string): Promise<void> {
  const response = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin },
    data: user,
  });
  expect(response.ok()).toBe(true);
}

function signInStatus(page: Page, user: User, origin: string): Promise<number> {
  const { email, password } = user;
  return page.request
    .post("/api/auth/sign-in/email", {
      headers: { origin },
      data: { email, password },
    })
    .then((response) => response.status());
}

for (const path of ["/account", "/account/password"]) {
  test(`${path} sends visitors to the sign-in page`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveURL("/sign-in");
    await expect(
      page.getByRole("heading", { name: "ログイン" }),
    ).toBeVisible();
  });
}

test("the account API refuses visitors", async ({ request }) => {
  const response = await request.get("/api/account");

  expect(response.status()).toBe(401);
});

test("shows the account to its owner", async ({ page, baseURL }) => {
  const user = newUser();
  await signUp(page, user, baseURL!);

  await page.goto("/");
  await page.getByRole("link", { name: "アカウント" }).click();

  await expect(page.getByText(user.email)).toBeVisible();
  const response = await page.request.get("/api/account");
  expect((await response.json()).data.email).toBe(user.email);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
});

test("changing the password locks out other devices", async ({
  page,
  browser,
  baseURL,
}) => {
  const user = newUser();
  const changed = { ...user, password: newUser().password };
  await signUp(page, user, baseURL!);
  const otherDevice = await (await browser.newContext()).newPage();
  expect(await signInStatus(otherDevice, user, baseURL!)).toBe(200);

  await page.goto("/account");
  await page.getByRole("link", { name: "パスワードを変更" }).click();
  await field(page, "現在のパスワード").fill(user.password);
  await field(page, "新しいパスワード").fill(changed.password);
  await page.getByRole("button", { name: "変更する" }).click();
  await expect(page.getByText("パスワードを変更しました")).toBeVisible();

  await page.getByRole("link", { name: "アカウントに戻る" }).click();
  await page.getByRole("link", { name: "パスワードを変更" }).click();
  await expect(field(page, "現在のパスワード")).toBeVisible();
  await expect(page.getByText("パスワードを変更しました")).toBeHidden();

  await otherDevice.goto("/account/password");
  await expect(otherDevice).toHaveURL("/sign-in");
  // Normal pages follow as soon as the other device's JWT is gone.
  await otherDevice.context().clearCookies({ name: SESSION_JWT });
  await otherDevice.goto("/account");
  await expect(otherDevice).toHaveURL("/sign-in");
  await page.goto("/account/password");
  await expect(field(page, "現在のパスワード")).toBeVisible();
  expect(await signInStatus(otherDevice, user, baseURL!)).toBe(401);
  expect(await signInStatus(otherDevice, changed, baseURL!)).toBe(200);
  await otherDevice.context().close();
});
