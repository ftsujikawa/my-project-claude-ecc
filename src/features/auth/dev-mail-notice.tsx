import type { ReactNode } from "react";
import { isLocalUrl, parseEnv } from "@/lib/env";
import styles from "./auth.module.css";

/** The mail catcher from compose.yaml. */
const MAIL_CATCHER_URL = "http://127.0.0.1:8025";

/** Tells developers why no mail arrives in their real mailbox. */
export function DevMailNotice(): ReactNode {
  if (process.env.NODE_ENV !== "development") return null;
  if (!isLocalUrl(parseEnv(process.env).SMTP_URL)) return null;

  return (
    <p className={styles.notice}>
      開発環境のため、メールは実際の宛先には届きません。
      <a href={MAIL_CATCHER_URL} target="_blank">
        受信ツール(新しいタブ)
      </a>
      で確認してください。
    </p>
  );
}
