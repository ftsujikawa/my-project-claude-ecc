import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailVerificationResult } from "@/features/auth/email-verification-result";

export const metadata: Metadata = {
  title: "メールアドレスの確認 | My Project",
};

export default function EmailVerifiedPage({
  searchParams,
}: PageProps<"/email-verified">) {
  return (
    <main>
      <h1>メールアドレスの確認</h1>
      <Suspense fallback={<p>読み込み中…</p>}>
        <EmailVerificationResult searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
