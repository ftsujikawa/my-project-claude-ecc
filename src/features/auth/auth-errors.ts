export interface AuthError {
  status: number;
  code?: string;
}

const TOO_MANY_REQUESTS = 429;
const UNAUTHORIZED = 401;
const SIGN_UP_REFUSALS = ["FAILED_TO_CREATE_USER", "INVALID_PROFILE"];

export const UNAVAILABLE_MESSAGE =
  "処理できませんでした。時間をおいてもう一度お試しください。";

export function authErrorMessage({ status, code }: AuthError): string {
  if (status === TOO_MANY_REQUESTS) {
    return "試行回数が多すぎます。しばらく待ってからもう一度お試しください。";
  }
  if (code === "INVALID_EMAIL_OR_PASSWORD") {
    return "メールアドレスまたはパスワードが正しくありません。登録後の確認がまだの場合は、届いた確認メールのリンクを開いてください。";
  }
  if (code === "INVALID_PASSWORD") {
    return "現在のパスワードが正しくありません。";
  }
  if (code === "INVALID_TOKEN") {
    return "リンクの有効期限が切れているか、すでに使われています。もう一度申請してください。";
  }
  if (status === UNAUTHORIZED) {
    return "ログインの有効期限が切れました。もう一度ログインしてください。";
  }
  if (code && SIGN_UP_REFUSALS.includes(code)) {
    return "登録できませんでした。入力内容を確認してください。";
  }
  return UNAVAILABLE_MESSAGE;
}
