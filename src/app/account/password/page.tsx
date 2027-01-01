import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PasswordChangeForm } from "@/features/auth/password-change-form";
import { requireFreshSession } from "@/lib/session";

export const metadata: Metadata = { title: "パスワードの変更 | My Project" };

async function ProtectedForm() {
  const { user } = await requireFreshSession();
  return <PasswordChangeForm email={user.email} />;
}

export default function PasswordPage() {
  return (
    <main>
      <h1>パスワードの変更</h1>
      <Suspense fallback={<p>読み込み中…</p>}>
        <ProtectedForm />
      </Suspense>
      <p>
        <Link href="/account">アカウントに戻る</Link>
      </p>
    </main>
  );
}
