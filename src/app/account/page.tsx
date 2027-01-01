import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountDetails } from "@/features/auth/account-details";

export const metadata: Metadata = { title: "アカウント | My Project" };

export default function AccountPage() {
  return (
    <main>
      <h1>アカウント</h1>
      <Suspense fallback={<p>読み込み中…</p>}>
        <AccountDetails />
      </Suspense>
    </main>
  );
}
