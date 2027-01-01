import { linkIn, receiveMails } from "../test/mailbox";
import {
  expect,
  newUser,
  type Page,
  signInNewUser,
  test,
  type User,
} from "./fixtures";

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

const confirmationNotice = (page: Page) =>
  page.getByText("確認メールを送りました");

test("signs up, confirms the email, signs in, and signs out", async ({
  page,
}) => {
  const user = newUser();

  await signUp(page, user);
  await expect(confirmationNotice(page)).toBeVisible();

  const [mail] = await receiveMails(user.email, 1);
  await page.goto(linkIn(mail));
  await expect(page.getByText("メールアドレスを確認しました")).toBeVisible();

  await page.getByRole("link", { name: "ログイン" }).click();
  await signIn(page, user);
  await expect(page).toHaveURL("/signed-in");
  await expect(
    page.getByRole("heading", { name: "ログインしました" }),
  ).toBeVisible();
  await expect(greeting(page, user)).toBeVisible();

  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(greeting(page, user)).toBeHidden();
});

test("asks unconfirmed users to open the link and sends a new one", async ({
  page,
}) => {
  const user = newUser();
  await signUp(page, user);
  await expect(confirmationNotice(page)).toBeVisible();

  await page.goto("/sign-in");
  await signIn(page, user);

  await expect(formError(page)).toContainText("確認メールのリンク");
  await receiveMails(user.email, 2);
});

test("explains a broken confirmation link", async ({ page }) => {
  await page.goto(
    "/api/auth/verify-email?token=broken&callbackURL=/email-verified",
  );

  await expect(page.getByText("正しくありません")).toBeVisible();
});

test("does not reveal that an email is registered", async ({
  page,
  context,
  baseURL,
}) => {
  const user = await signInNewUser(context.request, baseURL!);
  await context.clearCookies();

  await signUp(page, user);

  await expect(confirmationNotice(page)).toBeVisible();
  // The owner is told by mail instead.
  await receiveMails(user.email, 2);
});

test("forgets the sign-up notice after leaving the page", async ({ page }) => {
  await signUp(page, newUser());
  await expect(confirmationNotice(page)).toBeVisible();

  await page.getByRole("link", { name: "ログイン" }).click();
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
  await page.goBack();

  await expect(page.getByRole("heading", { name: "新規登録" })).toBeVisible();
  await expect(confirmationNotice(page)).toBeHidden();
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

test("forgets earlier form input after signing out", async ({
  page,
  context,
  baseURL,
}) => {
  const user = await signInNewUser(context.request, baseURL!);
  await context.clearCookies();
  await page.goto("/sign-up");
  await field(page, "メールアドレス").fill(user.email);
  await page.getByRole("link", { name: "ログイン" }).click();
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
  await signIn(page, user);
  await page.getByRole("button", { name: "ログアウト" }).click();

  await page.getByRole("link", { name: "新規登録" }).click();
  await expect(page.getByRole("heading", { name: "新規登録" })).toBeVisible();

  await expect(field(page, "メールアドレス")).toHaveValue("");
});

test.describe("before JavaScript has loaded", () => {
  test.use({ javaScriptEnabled: false });

  test("submitting a form keeps the password out of the URL", async ({
    page,
  }) => {
    const user = newUser();
    await page.goto("/sign-in");

    const [request] = await Promise.all([
      page.waitForRequest((candidate) => candidate.method() === "POST"),
      signIn(page, user),
    ]);

    expect(request.url()).not.toContain(user.password);
    expect(page.url()).not.toContain(user.password);
  });
});
