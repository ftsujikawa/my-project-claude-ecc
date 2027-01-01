import Link from "next/link";
import type { ReactNode } from "react";
import { requireSession } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

export async function AccountDetails(): Promise<ReactNode> {
  const { user } = await requireSession();

  return (
    <>
      <dl>
        <dt>名前</dt>
        <dd>{user.name}</dd>
        <dt>メールアドレス</dt>
        <dd>{user.email}</dd>
      </dl>
      <nav>
        <Link href="/">トップ</Link>
        <Link href="/account/password">パスワードを変更</Link>
      </nav>
      <SignOutButton />
    </>
  );
}
