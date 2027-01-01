import Link from "next/link";

// The built-in page uses inline styles, which the security policy blocks.
export default function NotFound() {
  return (
    <main>
      <h1>ページが見つかりません</h1>
      <p>
        <Link href="/">トップに戻る</Link>
      </p>
    </main>
  );
}
