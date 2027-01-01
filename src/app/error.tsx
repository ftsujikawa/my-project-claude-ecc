"use client";

interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <main>
      <h1>表示できませんでした</h1>
      <p>時間をおいてもう一度お試しください。</p>
      <button type="button" onClick={() => retry()}>
        再試行
      </button>
    </main>
  );
}
