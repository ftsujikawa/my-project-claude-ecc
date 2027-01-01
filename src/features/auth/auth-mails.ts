import type { Mail } from "@/lib/mailer";

const IGNORE_NOTICE =
  "このメールに心当たりがない場合は、何もせずに破棄してください。";

// These mails go to addresses that anyone can type in, so they must never
// repeat other input, such as the name.

export function verificationMail(to: string, link: string): Mail {
  return {
    to,
    subject: "メールアドレスの確認",
    text: `My Project への登録を受け付けました。

次のリンクを開いて、メールアドレスの確認を完了してください。
リンクの有効期限は 1 時間です。

${link}

ご自身で登録していない場合は、リンクを開かないでください。開くと、第三者が設定したパスワードでアカウントが有効になります。
`,
  };
}

export function alreadyRegisteredMail(to: string, signInLink: string): Mail {
  return {
    to,
    subject: "登録済みのメールアドレスです",
    text: `このメールアドレスで新規登録の操作がありましたが、すでに登録されています。

ご本人の場合は、次のページからログインしてください。

${signInLink}

${IGNORE_NOTICE}
`,
  };
}
