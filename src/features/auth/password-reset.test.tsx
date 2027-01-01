// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { authClient } from "./auth-client";
import { PasswordReset } from "./password-reset";
import { PasswordResetRequestForm } from "./password-reset-request-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("./auth-client", () => ({
  authClient: { requestPasswordReset: vi.fn(), resetPassword: vi.fn() },
}));

const requestPasswordReset = vi.mocked(authClient.requestPasswordReset);
const resetPassword = vi.mocked(authClient.resetPassword);
const PASSWORD = "long-enough-password";

const submit = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

async function openPage(searchParams: {
  token?: string | string[];
  error?: string;
}): Promise<void> {
  render(
    await PasswordReset({ searchParams: Promise.resolve(searchParams) }),
  );
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

test("requests a link without saying whether the email is registered", async () => {
  requestPasswordReset.mockResolvedValue({
    data: { status: true, message: "" },
    error: null,
  });
  render(<PasswordResetRequestForm />);

  await userEvent.type(
    screen.getByLabelText("メールアドレス"),
    "user@example.com",
  );
  await submit("メールを送る");

  expect(requestPasswordReset).toHaveBeenCalledWith({
    email: "user@example.com",
  });
  expect(screen.getByRole("status").textContent).toContain("登録されている場合");
});

test("sets a new password with the token from the link", async () => {
  resetPassword.mockResolvedValue({ data: { status: true }, error: null });
  await openPage({ token: "token-from-link" });

  const input = screen.getByLabelText<HTMLInputElement>("新しいパスワード");
  await userEvent.type(input, PASSWORD);
  await submit("再設定する");

  expect(resetPassword).toHaveBeenCalledWith({
    newPassword: PASSWORD,
    token: "token-from-link",
  });
  expect(screen.getByRole("status").textContent).toContain("再設定しました");
  expect(input.value).toBe("");
});

test("offers a new link when the token is refused on submit", async () => {
  resetPassword.mockResolvedValue({
    data: null,
    error: { status: 400, code: "INVALID_TOKEN" },
  });
  await openPage({ token: "used-token" });

  await userEvent.type(screen.getByLabelText("新しいパスワード"), PASSWORD);
  await submit("再設定する");

  expect(screen.getByRole("alert").textContent).toContain("もう一度申請");
  expect(screen.getByRole("link", { name: "もう一度申請する" })).toBeDefined();
});

test.each([
  ["a refused link", { error: "INVALID_TOKEN", token: "refused" }],
  ["a visit without a link", {}],
  ["a repeated token", { token: ["a", "b"] }],
])("offers a new link for %s", async (_case, searchParams) => {
  await openPage(searchParams);

  expect(screen.queryByLabelText("新しいパスワード")).toBeNull();
  const link = screen.getByRole("link", { name: "もう一度申請する" });
  expect(link.getAttribute("href")).toBe("/forgot-password");
});
