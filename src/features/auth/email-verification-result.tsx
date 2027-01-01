import Link from "next/link";
import type { ReactNode } from "react";

interface EmailVerificationResultProps {
  searchParams: Promise<{
    error?: string | string[];
    verified?: string | string[];
  }>;
}

function resultMessage(hasError: boolean, isVerified: boolean): string {
  if (hasError) {
    return "リンクの有効期限が切れているか、正しくありません。ログインしてください。確認が済んでいない場合は、新しい確認メールを送ります(1 時間に 3 通まで)。";
  }
  if (isVerified) {
    return "メールアドレスを確認しました。ログインしてください。";
  }
  return "登録を完了するには、確認メールのリンクを開いてください。";
}

export async function EmailVerificationResult({
  searchParams,
}: EmailVerificationResultProps): Promise<ReactNode> {
  const { error, verified } = await searchParams;

  return (
    <>
      <p>{resultMessage(Boolean(error), Boolean(verified))}</p>
      <nav>
        <Link href="/sign-in">ログイン</Link>
      </nav>
    </>
  );
}
