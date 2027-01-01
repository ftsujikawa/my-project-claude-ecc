// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { EmailVerificationResult } from "./email-verification-result";

afterEach(cleanup);

test.each([
  ["a confirmed address", { verified: "1" }, "メールアドレスを確認しました"],
  [
    "a refused link",
    { verified: "1", error: "TOKEN_EXPIRED" },
    "確認が済んでいない場合は、新しい確認メールを送ります(1 時間に 3 通まで)",
  ],
  ["a visit without a link", {}, "確認メールのリンクを開いてください"],
])("explains %s", async (_case, searchParams, message) => {
  render(
    await EmailVerificationResult({
      searchParams: Promise.resolve(searchParams),
    }),
  );

  expect(screen.getByText(message, { exact: false })).toBeDefined();
  expect(screen.getByRole("link", { name: "ログイン" })).toBeDefined();
});
