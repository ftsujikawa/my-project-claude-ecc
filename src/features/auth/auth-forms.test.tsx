// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { authClient } from "./auth-client";
import { PasswordChangeForm } from "./password-change-form";
import { reloadAtHome } from "./reload-at-home";
import { SignInForm } from "./sign-in-form";
import { SignOutButton } from "./sign-out-button";
import { SignUpForm } from "./sign-up-form";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./reload-at-home", () => ({ reloadAtHome: vi.fn() }));
vi.mock("./auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
    signOut: vi.fn(),
    changePassword: vi.fn(),
  },
}));

const signIn = vi.mocked(authClient.signIn.email);
const signUp = vi.mocked(authClient.signUp.email);
const signOut = vi.mocked(authClient.signOut);
const changePassword = vi.mocked(authClient.changePassword);
const PASSWORD = "long-enough-password";

const field = (label: string) =>
  screen.getByLabelText<HTMLInputElement>(label);
const submit = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

async function fillSignIn(): Promise<void> {
  await userEvent.type(field("メールアドレス"), "user@example.com");
  await userEvent.type(field("パスワード"), PASSWORD);
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

test("signs in, clears the password, and opens the success page", async () => {
  signIn.mockResolvedValue({ data: {}, error: null });
  render(<SignInForm />);

  await fillSignIn();
  await submit("ログイン");

  expect(signIn).toHaveBeenCalledWith({
    email: "user@example.com",
    password: PASSWORD,
  });
  expect(router.replace).toHaveBeenCalledWith("/signed-in");
  expect(router.refresh).toHaveBeenCalled();
  expect(field("パスワード").value).toBe("");
});

test("shows a refusal and stays on the page", async () => {
  signIn.mockResolvedValue({
    data: null,
    error: { status: 401, code: "INVALID_EMAIL_OR_PASSWORD" },
  });
  render(<SignInForm />);

  await fillSignIn();
  await submit("ログイン");

  expect(screen.getByRole("alert").textContent).toContain("正しくありません");
  expect(router.replace).not.toHaveBeenCalled();
});

test("recovers when the network request fails", async () => {
  signIn.mockRejectedValue(new TypeError("Failed to fetch"));
  render(<SignInForm />);

  await fillSignIn();
  await submit("ログイン");

  expect(screen.getByRole("alert").textContent).toContain("時間をおいて");
  await submit("ログイン");
  expect(signIn).toHaveBeenCalledTimes(2);
});

test("blocks repeated submits while a request is running", async () => {
  signIn.mockReturnValue(new Promise(() => undefined));
  render(<SignInForm />);

  await fillSignIn();
  await submit("ログイン");

  const button = screen.getByRole("button", { name: "送信中…" });
  await userEvent.click(button);
  expect(signIn).toHaveBeenCalledTimes(1);
  // A disabled button would drop keyboard focus.
  expect(document.activeElement).toBe(button);
});

test("links each sign-up problem to its field without sending it", async () => {
  render(<SignUpForm />);

  await submit("登録する");

  for (const [label, message] of [
    ["名前", "名前を入力してください"],
    ["メールアドレス", "メールアドレスの形式で入力してください"],
    ["パスワード", "パスワードは 12 文字以上で入力してください"],
  ]) {
    const input = field(label);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby")!.split(" ");
    const texts = describedBy.map(
      (id) => document.getElementById(id)?.textContent,
    );
    expect(texts).toContain(message);
  }
  expect(document.activeElement).toBe(field("名前"));
  expect(signUp).not.toHaveBeenCalled();
});

test("sends valid sign-up input", async () => {
  signUp.mockResolvedValue({ data: {}, error: null });
  render(<SignUpForm />);

  await userEvent.type(field("名前"), "山田");
  await fillSignIn();
  await submit("登録する");

  expect(signUp).toHaveBeenCalledWith({
    name: "山田",
    email: "user@example.com",
    password: PASSWORD,
  });
  expect(screen.getByRole("status").textContent).toContain("確認メール");
  expect(router.replace).not.toHaveBeenCalled();
});

async function fillPasswordChange(): Promise<void> {
  await userEvent.type(field("現在のパスワード"), "current");
  await userEvent.type(field("新しいパスワード"), PASSWORD);
}

test("changes the password, ends other sessions, and confirms it", async () => {
  changePassword.mockResolvedValue({ data: {}, error: null });
  render(<PasswordChangeForm email="user@example.com" />);

  // Screen readers only announce changes to a region that already exists.
  expect(screen.getByRole("status").textContent).toBe("");
  // Tells password managers which saved account to update.
  const username = document.querySelector<HTMLInputElement>(
    'input[autocomplete="username"]',
  );
  expect(username?.value).toBe("user@example.com");

  await fillPasswordChange();
  await submit("変更する");

  expect(changePassword).toHaveBeenCalledWith({
    currentPassword: "current",
    newPassword: PASSWORD,
    revokeOtherSessions: true,
  });
  expect(screen.getByRole("status").textContent).toContain("変更しました");
  expect(field("現在のパスワード").value).toBe("");
  expect(field("新しいパスワード").value).toBe("");
  expect(router.replace).not.toHaveBeenCalled();
});

test("explains a wrong current password", async () => {
  changePassword.mockResolvedValue({
    data: null,
    error: { status: 400, code: "INVALID_PASSWORD" },
  });
  render(<PasswordChangeForm email="user@example.com" />);

  await fillPasswordChange();
  await submit("変更する");

  expect(screen.getByRole("alert").textContent).toContain("現在のパスワード");
  expect(screen.getByRole("status").textContent).toBe("");
});

test("reloads the whole page after signing out", async () => {
  signOut.mockResolvedValue({ data: { success: true }, error: null });
  render(<SignOutButton />);

  await submit("ログアウト");

  expect(reloadAtHome).toHaveBeenCalled();
});

test.each([
  ["refused", () => signOut.mockResolvedValue({ data: null, error: { status: 500 } })],
  ["unreachable", () => signOut.mockRejectedValue(new TypeError("offline"))],
])("says so when signing out is %s", async (_, arrange) => {
  arrange();
  render(<SignOutButton />);

  await submit("ログアウト");

  expect(screen.getByRole("alert").textContent).toContain("ログアウトできません");
  expect(reloadAtHome).not.toHaveBeenCalled();
});
