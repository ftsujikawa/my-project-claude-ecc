import Link from "next/link";
import type { ReactNode } from "react";
import { PasswordResetForm } from "./password-reset-form";

interface PasswordResetProps {
  searchParams: Promise<{
    error?: string | string[];
    token?: string | string[];
  }>;
}

export async function PasswordReset({
  searchParams,
}: PasswordResetProps): Promise<ReactNode> {
  const { error, token } = await searchParams;

  const isRefused = Boolean(error) || typeof token !== "string";

  return (
    <>
      {isRefused ? (
        <p>
          リンクの有効期限が切れているか、すでに使われているか、正しくありません。
        </p>
      ) : (
        <PasswordResetForm token={token} />
      )}
      <p>
        <Link href="/forgot-password">もう一度申請する</Link>
      </p>
    </>
  );
}
