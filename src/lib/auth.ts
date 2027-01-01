import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { logAuthEvent } from "./auth-logger";
import { parseEnv } from "./env";

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

const env = parseEnv(process.env);

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  logger: { log: logAuthEvent },
  emailAndPassword: { enabled: true },
  session: {
    expiresIn: 7 * DAY,
    updateAge: DAY,
    // A signed JWT that is trusted without a database read until maxAge, so a
    // revoked session can stay usable for that long. Pass disableCookieCache
    // to getSession wherever revocation must take effect immediately.
    cookieCache: { enabled: true, strategy: "jwt", maxAge: 5 * MINUTE },
  },
});
