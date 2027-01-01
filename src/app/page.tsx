import { Suspense } from "react";
import { SessionStatus } from "@/features/auth/session-status";

export default function Home() {
  return (
    <main>
      <h1>My Project</h1>
      <Suspense fallback={<p>読み込み中…</p>}>
        <SessionStatus />
      </Suspense>
    </main>
  );
}
