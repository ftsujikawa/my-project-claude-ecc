import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { auth } from "@/lib/auth";
import { SignOutButton } from "./sign-out-button";

export async function SessionStatus(): Promise<ReactNode> {
  const session = await auth.api.getSession({ headers: await headers() });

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
      <SignOutButton />
    </>
  );
}
