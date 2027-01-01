import { integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./schema";

/** Mails sent to each user. Kept apart from schema.ts, which is generated. */
export const mailQuota = pgTable(
  "mail_quota",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    count: integer("count").notNull(),
    windowStartedAt: timestamp("window_started_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.kind] })],
);
