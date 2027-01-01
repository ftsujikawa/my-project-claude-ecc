import type { Mail } from "@/lib/mailer";

const IGNORE_NOTICE =
  "このメールに心当たりがない場合は、何もせずに破棄してください。";

// These mails go to addresses that anyone can type in, so they must never
// repeat other input, such as the name.

export function verificationMail(to: string, link: string): Mail {
  return {
    kind: "verification",
    to,
    subject: "メールアドレスの確認",
    text: `My Project への登録を受け付けました。

次のリンクを開いて、メールアドレスの確認を完了してください。
リンクの有効期限は 1 時間です。

${link}

ご自身で登録していない場合は、リンクを開かないでください。開くと、第三者が設定したパスワードでアカウントが有効になります。開いてしまった場合は、ログイン画面の「パスワードを忘れた場合」から再設定すると、ご自身のアカウントとして使えます。
`,
  };
}

export function alreadyRegisteredMail(to: string, signInLink: string): Mail {
  return {
    kind: "already-registered",
    to,
    subject: "登録済みのメールアドレスです",
    text: `このメールアドレスで新規登録の操作がありましたが、すでに登録されています。

ご本人の場合は、次のページからログインしてください。パスワードが分からないときは、同じページから再設定できます。

${signInLink}

${IGNORE_NOTICE}
`,
  };
}

export function passwordResetMail(to: string, link: string): Mail {
  return {
    kind: "password-reset",
    to,
    subject: "パスワードの再設定",
    text: `パスワードの再設定を受け付けました。

次のリンクを開いて、新しいパスワードを設定してください。
リンクの有効期限は 1 時間で、一度だけ使えます。

${link}

${IGNORE_NOTICE}パスワードは変更されません。
`,
  };
}
