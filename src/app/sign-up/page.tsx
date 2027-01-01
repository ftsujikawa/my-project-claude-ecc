import type { Metadata } from "next";
import Link from "next/link";
import { DevMailNotice } from "@/features/auth/dev-mail-notice";
import { SignUpForm } from "@/features/auth/sign-up-form";

export const metadata: Metadata = { title: "新規登録 | My Project" };

export default function SignUpPage() {
  return (
    <main>
      <h1>新規登録</h1>
      <SignUpForm />
      <DevMailNotice />
      <p>
        登録済みの場合は<Link href="/sign-in">ログイン</Link>
      </p>
    </main>
  );
}
