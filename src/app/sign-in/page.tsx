import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/features/auth/sign-in-form";

export const metadata: Metadata = { title: "ログイン | My Project" };

export default function SignInPage() {
  return (
    <main>
      <h1>ログイン</h1>
      <SignInForm />
      <p>
        アカウントがない場合は<Link href="/sign-up">新規登録</Link>
      </p>
    </main>
  );
}
