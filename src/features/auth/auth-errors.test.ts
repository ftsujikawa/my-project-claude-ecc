import { expect, test } from "vitest";
import { authErrorMessage } from "./auth-errors";

test.each([
  [{ status: 429 }, "試行回数"],
  [{ status: 401, code: "INVALID_EMAIL_OR_PASSWORD" }, "確認メールのリンク"],
  [{ status: 422, code: "FAILED_TO_CREATE_USER" }, "登録できません"],
  [{ status: 400, code: "INVALID_PASSWORD" }, "現在のパスワード"],
  [{ status: 400, code: "INVALID_TOKEN" }, "もう一度申請"],
  [{ status: 401, code: "UNAUTHORIZED" }, "もう一度ログイン"],
  [{ status: 403, code: "INVALID_ORIGIN" }, "時間をおいて"],
  [{ status: 500 }, "時間をおいて"],
])("explains %j", (error, expected) => {
  expect(authErrorMessage(error)).toContain(expected);
});
