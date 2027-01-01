import type { Metadata } from "next";
import Link from "next/link";
import { DevMailNotice } from "@/features/auth/dev-mail-notice";
import { PasswordResetRequestForm } from "@/features/auth/password-reset-request-form";

export const metadata: Metadata = { title: "パスワードの再設定 | My Project" };

export default function ForgotPasswordPage() {
  return (
    <main>
      <h1>パスワードの再設定</h1>
      <p>登録したメールアドレスに、再設定用のリンクを送ります。</p>
      <PasswordResetRequestForm />
      <DevMailNotice />
      <p>
        <Link href="/sign-in">ログインに戻る</Link>
      </p>
    </main>
  );
}
