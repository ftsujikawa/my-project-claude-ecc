import Link from "next/link";
import type { ReactNode } from "react";
import { requireSession } from "@/lib/session";
import styles from "./auth.module.css";
import { SignOutButton } from "./sign-out-button";

/** Includes the heading, so that visitors never see it before the redirect. */
export async function SignedIn(): Promise<ReactNode> {
  const { user } = await requireSession();

  return (
    <>
      <div className={styles.success}>
        <span aria-hidden="true" className={styles.successMark}>
          ✓
        </span>
        <h1>ログインしました</h1>
      </div>
      <p>{user.name} さんとしてログイン中です。</p>
      <nav>
        <Link href="/">トップ</Link>
        <Link href="/account">アカウント</Link>
      </nav>
      <SignOutButton />
    </>
  );
}
