import { expect, newUser, type Page, test } from "./fixtures";

type User = ReturnType<typeof newUser>;

// Next.js keeps visited pages mounted but hidden, so match visible fields only.
const field = (page: Page, label: string) =>
  page.getByLabel(label).filter({ visible: true });

async function signUp(page: Page, user: User): Promise<void> {
  await page.goto("/sign-up");
  await field(page, "名前").fill(user.name);
  await field(page, "メールアドレス").fill(user.email);
  await field(page, "パスワード").fill(user.password);
  await page.getByRole("button", { name: "登録する" }).click();
}

async function signIn(page: Page, user: User): Promise<void> {
  await field(page, "メールアドレス").fill(user.email);
  await field(page, "パスワード").fill(user.password);
  await page.getByRole("button", { name: "ログイン" }).click();
}

const greeting = (page: Page, user: User) =>
  page.getByText(`${user.name} さんとしてログイン中`);

// Next.js adds its own empty role=alert element to every page.
const formError = (page: Page) => page.getByRole("main").getByRole("alert");

test("signs up, signs out, and signs back in", async ({ page }) => {
  const user = newUser();

  await signUp(page, user);
  await expect(greeting(page, user)).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(greeting(page, user)).toBeHidden();

  await page.getByRole("link", { name: "ログイン" }).click();
  await signIn(page, user);
  await expect(greeting(page, user)).toBeVisible();
});

test("does not reveal that an email is registered in the form", async ({
  page,
  context,
}) => {
  const user = newUser();
  await signUp(page, user);
  await expect(greeting(page, user)).toBeVisible();
  await context.clearCookies();

  await signUp(page, user);

  await expect(formError(page)).toContainText("登録できませんでした");
});

test("refuses wrong passwords, then limits further attempts", async ({
  page,
}) => {
  await page.goto("/sign-in");

  for (let attempt = 0; attempt < 3; attempt++) {
    await signIn(page, newUser());
    await expect(formError(page)).toContainText("正しくありません");
  }
  await signIn(page, newUser());

  await expect(formError(page)).toContainText("試行回数");
});

test("forgets a typed password after leaving the page", async ({ page }) => {
  await page.goto("/sign-up");
  await field(page, "メールアドレス").fill("user@example.com");
  await field(page, "パスワード").fill("typed-but-not-sent");

  await page.getByRole("link", { name: "ログイン" }).click();
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
  await page.goBack();

  await expect(page.getByRole("heading", { name: "新規登録" })).toBeVisible();
  await expect(field(page, "パスワード")).toHaveValue("");
});

test("forgets earlier form input after signing out", async ({ page }) => {
  const user = newUser();
  await page.goto("/sign-in");
  await signIn(page, user);
  await expect(formError(page)).toContainText("正しくありません");
  await page.getByRole("link", { name: "新規登録" }).click();
  await field(page, "名前").fill(user.name);
  await field(page, "メールアドレス").fill(user.email);
  await field(page, "パスワード").fill(user.password);
  await page.getByRole("button", { name: "登録する" }).click();
  await page.getByRole("button", { name: "ログアウト" }).click();

  await page.getByRole("link", { name: "ログイン" }).click();

  await expect(field(page, "メールアドレス")).toHaveValue("");
  await expect(formError(page)).toBeHidden();
});
