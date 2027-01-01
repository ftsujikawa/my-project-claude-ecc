import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PasswordReset } from "@/features/auth/password-reset";

export const metadata: Metadata = {
  title: "新しいパスワードの設定 | My Project",
  // The URL contains the token from the mail.
  referrer: "no-referrer",
};

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <main>
      <h1>新しいパスワードの設定</h1>
      <Suspense fallback={<p>読み込み中…</p>}>
        <PasswordReset searchParams={searchParams} />
      </Suspense>
      <p>
        <Link href="/sign-in">ログイン</Link>
      </p>
    </main>
  );
}
