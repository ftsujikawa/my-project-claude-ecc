import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  profileSchema,
} from "@/features/auth/credentials";
import { logAuthEvent } from "./auth-logger";
import { parseEnv } from "./env";

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

const env = parseEnv(process.env);

const updatedProfileSchema = profileSchema.partial();

/** Enforced here as well, because requests can bypass the forms. */
async function validateProfile(
  schema: typeof profileSchema | typeof updatedProfileSchema,
  profile: unknown,
) {
  const result = schema.safeParse(profile);
  if (!result.success) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_PROFILE",
      message: result.error.issues[0].message,
    });
  }
  return { data: result.data };
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  logger: { log: logAuthEvent },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
  },
  // Both would sign a new JWT from the old one without reading the database,
  // which would let a revoked session renew itself. Anything that replaces
  // them has to check the session with disableCookieCache first.
  disabledPaths: ["/update-user", "/update-session"],
  databaseHooks: {
    user: {
      create: { before: (user) => validateProfile(profileSchema, user) },
      update: { before: (user) => validateProfile(updatedProfileSchema, user) },
    },
  },
  session: {
    expiresIn: 7 * DAY,
    updateAge: DAY,
    // A signed JWT that is trusted without a database read until maxAge, so a
    // revoked session can stay usable for that long. Pass disableCookieCache
    // to getSession wherever revocation must take effect immediately.
    cookieCache: { enabled: true, strategy: "jwt", maxAge: 5 * MINUTE },
  },
});
