import { expect, test } from "vitest";
import { authErrorMessage } from "./auth-errors";

test.each([
  [{ status: 429 }, "試行回数"],
  [{ status: 401, code: "INVALID_EMAIL_OR_PASSWORD" }, "正しくありません"],
  [{ status: 422, code: "FAILED_TO_CREATE_USER" }, "登録できません"],
  [{ status: 400, code: "INVALID_PASSWORD" }, "現在のパスワード"],
  [{ status: 401, code: "UNAUTHORIZED" }, "もう一度ログイン"],
  [{ status: 403, code: "INVALID_ORIGIN" }, "時間をおいて"],
  [{ status: 500 }, "時間をおいて"],
])("explains %j", (error, expected) => {
  expect(authErrorMessage(error)).toContain(expected);
});

test("does not say that an email address is already registered", () => {
  const duplicate = authErrorMessage({
    status: 422,
    code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
  });

  expect(duplicate).toBe(
    authErrorMessage({ status: 422, code: "FAILED_TO_CREATE_USER" }),
  );
});
