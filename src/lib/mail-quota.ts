import { lt, lte, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { mailQuota } from "@/db/mail-quota";

const MAX_MAILS = 3;
const WINDOW_MS = 60 * 60 * 1000;

/**
 * Counted separately, so that nobody can use up an owner's password reset
 * mails by signing up with their address.
 */
export type MailKind = "verification" | "already-registered" | "password-reset";

/**
 * Anyone can make the app mail any address, so the number is limited. Checking
 * and counting are one statement, which also holds for simultaneous requests.
 */
export async function takeMailQuota(
  userId: string,
  kind: MailKind,
): Promise<boolean> {
  const now = new Date();
  const { count, windowStartedAt } = mailQuota;
  const isExpired = lte(windowStartedAt, new Date(now.getTime() - WINDOW_MS));

  const taken = await db
    .insert(mailQuota)
    .values({ userId, kind, count: 1, windowStartedAt: now })
    .onConflictDoUpdate({
      target: [mailQuota.userId, mailQuota.kind],
      set: {
        count: sql`case when ${isExpired} then 1 else ${count} + 1 end`,
        windowStartedAt: sql`case when ${isExpired} then excluded.window_started_at else ${windowStartedAt} end`,
      },
      setWhere: or(isExpired, lt(count, MAX_MAILS)),
    })
    .returning({ kind: mailQuota.kind });
  return taken.length > 0;
}
