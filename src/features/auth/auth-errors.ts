export interface AuthError {
  status: number;
  code?: string;
}

const TOO_MANY_REQUESTS = 429;
const UNAUTHORIZED = 401;
const SIGN_UP_REFUSALS = [
  "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
  "FAILED_TO_CREATE_USER",
  "INVALID_PROFILE",
];

export const UNAVAILABLE_MESSAGE =
  "処理できませんでした。時間をおいてもう一度お試しください。";

/** Never says that an email is registered, so the form does not confirm it. */
export function authErrorMessage({ status, code }: AuthError): string {
  if (status === TOO_MANY_REQUESTS) {
    return "試行回数が多すぎます。しばらく待ってからもう一度お試しください。";
  }
  if (code === "INVALID_EMAIL_OR_PASSWORD") {
    return "メールアドレスまたはパスワードが正しくありません。";
  }
  if (code === "INVALID_PASSWORD") {
    return "現在のパスワードが正しくありません。";
  }
  if (status === UNAUTHORIZED) {
    return "ログインの有効期限が切れました。もう一度ログインしてください。";
  }
  if (code && SIGN_UP_REFUSALS.includes(code)) {
    return "登録できませんでした。入力内容を確認してください。登録済みの場合はログインしてください。";
  }
  return UNAVAILABLE_MESSAGE;
}
