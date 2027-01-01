import type { Metadata } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Project",
  description: "メールアドレスとパスワードで利用できる Web アプリ",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Pages built in advance could not contain the nonce of the security policy.
  await connection();
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
