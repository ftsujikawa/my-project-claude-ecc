import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentSession } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

export async function SessionStatus(): Promise<ReactNode> {
  const session = await getCurrentSession();

  if (!session) {
    return (
      <nav>
        <Link href="/sign-in">ログイン</Link>
        <Link href="/sign-up">新規登録</Link>
      </nav>
    );
  }
  return (
    <>
      <p>{session.user.name} さんとしてログイン中</p>
      <nav>
        <Link href="/account">アカウント</Link>
      </nav>
      <SignOutButton />
    </>
  );
}
