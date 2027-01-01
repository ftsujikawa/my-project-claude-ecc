import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import {
  alreadyRegisteredMail,
  verificationMail,
} from "@/features/auth/auth-mails";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  profileSchema,
} from "@/features/auth/credentials";
import { logAuthEvent } from "./auth-logger";
import { parseEnv } from "./env";
import { hideUnverifiedEmail } from "./hide-unverified-email";
import { sendMailAfterResponse } from "./mailer";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const EMAIL_VERIFIED_PATH = "/email-verified?verified=1";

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

/** Ignores the destination in the request, which the sender controls. */
function withVerifiedPage(link: string): string {
  const url = new URL(link);
  url.searchParams.set("callbackURL", EMAIL_VERIFIED_PATH);
  return url.href;
}

/**
 * Better Auth looks the email up before the database hooks run. Without this,
 * a bad name would only be refused for emails that are not registered yet.
 */
const validateSignUp = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-up/email") return;
  const { data } = await validateProfile(profileSchema, ctx.body);
  return { context: { body: { ...ctx.body, ...data } } };
});

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  logger: { log: logAuthEvent },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    // Also makes sign-up answer alike whether or not the email is registered.
    requireEmailVerification: true,
    onExistingUserSignUp: async ({ user }) => {
      const signInLink = `${env.BETTER_AUTH_URL}/sign-in`;
      sendMailAfterResponse(alreadyRegisteredMail(user.email, signInLink));
    },
  },
  emailVerification: {
    expiresIn: HOUR,
    sendOnSignUp: true,
    // Signing in is how users ask for a new link, since it needs the password.
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      sendMailAfterResponse(verificationMail(user.email, withVerifiedPage(url)));
    },
  },
  hooks: { before: validateSignUp },
  plugins: [hideUnverifiedEmail],
  disabledPaths: [
    // Both would sign a new JWT from the old one without reading the database,
    // which would let a revoked session renew itself. Anything that replaces
    // them has to check the session with disableCookieCache first.
    "/update-user",
    "/update-session",
    // Would send mails to an unconfirmed address without asking for a password.
    "/send-verification-email",
  ],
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
