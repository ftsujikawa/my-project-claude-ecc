import type { Metadata } from "next";
import { Suspense } from "react";
import { SignedIn } from "@/features/auth/signed-in";

export const metadata: Metadata = { title: "ログイン完了 | My Project" };

export default function SignedInPage() {
  return (
    <main>
      <Suspense fallback={<p>読み込み中…</p>}>
        <SignedIn />
      </Suspense>
    </main>
  );
}
