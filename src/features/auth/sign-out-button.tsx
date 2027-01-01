"use client";

import { type ReactNode, useState } from "react";
import styles from "./auth.module.css";
import { authClient } from "./auth-client";
import { reloadAtHome } from "./reload-at-home";

async function signOut(): Promise<boolean> {
  try {
    const { error } = await authClient.signOut();
    return !error;
  } catch {
    return false;
  }
}

export function SignOutButton(): ReactNode {
  const [isPending, setIsPending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  async function handleClick() {
    if (isPending) return;
    setIsPending(true);
    setHasFailed(false);
    if (await signOut()) return reloadAtHome();
    setHasFailed(true);
    setIsPending(false);
  }

  return (
    <>
      <button type="button" onClick={handleClick} aria-disabled={isPending}>
        ログアウト
      </button>
      {hasFailed && (
        <p role="alert" className={styles.error}>
          ログアウトできませんでした。もう一度お試しください。
        </p>
      )}
    </>
  );
}
