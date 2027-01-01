import { Client } from "pg";
import { testDatabaseUrl } from "../test/database";
import { linkIn, receiveMails } from "../test/mailbox";
import { expect, newUser, signInNewUser, test } from "./fixtures";

async function rateLimitKeys(): Promise<string> {
  const connectionString = testDatabaseUrl(process.env.APP_DATABASE_URL);
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rows } = await client.query("select key from rate_limit");
    expect(rows.length).toBeGreaterThan(0);
    return JSON.stringify(rows);
  } finally {
    await client.end();
  }
}

test("resets a forgotten password and ends the open session", async ({
  page,
  baseURL,
}) => {
  const user = await signInNewUser(page.request, baseURL!);
  const password = newUser().password;

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "パスワードを忘れた場合" }).click();
  await expect(
    page.getByRole("heading", { name: "パスワードの再設定" }),
  ).toBeVisible();
  await page
    .getByLabel("メールアドレス")
    .filter({ visible: true })
    .fill(user.email);
  await page.getByRole("button", { name: "メールを送る" }).click();
  await expect(page.getByText("登録されている場合")).toBeVisible();

  const [mail] = await receiveMails(user.email, 2);
  const response = await page.goto(linkIn(mail));
  // The page contains the token, so nothing may keep a copy.
  expect(response!.headers()["cache-control"]).toContain("no-store");
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "no-referrer",
  );
  const token = new URL(page.url()).searchParams.get("token")!;
  expect(await rateLimitKeys()).not.toContain(token);
  await page.getByLabel("新しいパスワード").fill(password);
  await page.getByRole("button", { name: "再設定する" }).click();
  await expect(page.getByText("パスワードを再設定しました")).toBeVisible();

  await page.goto("/account/password");
  await expect(page).toHaveURL("/sign-in");
  await page.getByLabel("メールアドレス").fill(user.email);
  await page.getByLabel("パスワード").fill(password);
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(
    page.getByText(`${user.name} さんとしてログイン中`),
  ).toBeVisible();
});

test("offers a new link when the mailed one is refused", async ({ page }) => {
  await page.goto(
    "/api/auth/reset-password/broken?callbackURL=/reset-password",
  );

  await page.getByRole("link", { name: "もう一度申請する" }).click();

  await expect(page).toHaveURL("/forgot-password");
});
