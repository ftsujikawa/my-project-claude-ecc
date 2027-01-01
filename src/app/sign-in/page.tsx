import type { Metadata } from "next";
import Link from "next/link";
import { DevMailNotice } from "@/features/auth/dev-mail-notice";
import { SignInForm } from "@/features/auth/sign-in-form";

export const metadata: Metadata = { title: "ログイン | My Project" };

export default function SignInPage() {
  return (
    <main>
      <h1>ログイン</h1>
      <SignInForm />
      <DevMailNotice />
      <p>
        <Link href="/forgot-password">パスワードを忘れた場合</Link>
      </p>
      <p>
        アカウントがない場合は<Link href="/sign-up">新規登録</Link>
      </p>
    </main>
  );
}
