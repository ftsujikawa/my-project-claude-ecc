import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import {
  alreadyRegisteredMail,
  passwordResetMail,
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
import { refuseOutdatedChange, refuseOutdatedSignIn } from "./password-races";
import { cancelResetLinks, finishPasswordReset } from "./password-reset";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const EMAIL_VERIFIED_PATH = "/email-verified?verified=1";
const RESET_PASSWORD_PATH = "/reset-password";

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
function withDestination(link: string, path: string): string {
  const url = new URL(link);
  url.searchParams.set("callbackURL", path);
  return url.href;
}

const LONE_SURROGATE = /\p{Cs}/u;

/**
 * Better Auth fails on these, but only after looking the email up, so the
 * failure would reveal whether it is registered.
 */
function refuseBrokenText(body: unknown): void {
  const isBroken = Object.values(body ?? {}).some(
    (value) => typeof value === "string" && LONE_SURROGATE.test(value),
  );
  if (isBroken) throw new APIError("BAD_REQUEST", { code: "INVALID_TEXT" });
}

/**
 * Better Auth looks the email up before the database hooks run. Without this,
 * a bad name would only be refused for emails that are not registered yet.
 */
const validateInput = createAuthMiddleware(async (ctx) => {
  refuseBrokenText(ctx.body);
  if (ctx.path !== "/sign-up/email") return;
  const { data } = await validateProfile(profileSchema, ctx.body);
  return { context: { body: { ...ctx.body, ...data } } };
});

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  logger: { log: logAuthEvent },
  // Otherwise unexpected errors are printed together with their SQL values.
  // The auth handler catches and logs them instead.
  onAPIError: { throw: true },
  // Shared by all servers and kept across restarts, unlike the default.
  rateLimit: {
    storage: "database",
    // Limits are stored with the path, which contains the token here. Tokens
    // are too long to guess, so this path needs no limit.
    customRules: { "/reset-password/*": false },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    // Also makes sign-up answer alike whether or not the email is registered.
    requireEmailVerification: true,
    onExistingUserSignUp: async ({ user }) => {
      const signInLink = `${env.BETTER_AUTH_URL}/sign-in`;
      sendMailAfterResponse(
        user.id,
        alreadyRegisteredMail(user.email, signInLink),
      );
    },
    resetPasswordTokenExpiresIn: HOUR,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const link = withDestination(url, RESET_PASSWORD_PATH);
      sendMailAfterResponse(user.id, passwordResetMail(user.email, link));
    },
    onPasswordReset: ({ user }) => finishPasswordReset(user.id),
  },
  emailVerification: {
    expiresIn: HOUR,
    sendOnSignUp: true,
    // Signing in is how users ask for a new link, since it needs the password.
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      const link = withDestination(url, EMAIL_VERIFIED_PATH);
      sendMailAfterResponse(user.id, verificationMail(user.email, link));
    },
  },
  // Otherwise a leaked database would contain working reset links.
  verification: { storeIdentifier: "hashed" },
  hooks: { before: validateInput },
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
    account: {
      update: { before: refuseOutdatedChange, after: cancelResetLinks },
    },
    session: { create: { after: refuseOutdatedSignIn } },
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
