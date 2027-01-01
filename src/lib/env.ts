import { z } from "zod";

const MIN_SECRET_LENGTH = 32;

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

export function isLocalUrl(url: string): boolean {
  return LOCAL_HOSTS.includes(new URL(url).hostname);
}

/** Better Auth only marks cookies Secure when the app URL uses https. */
function isSafeInProduction(url: string): boolean {
  return new URL(url).protocol === "https:" || isLocalUrl(url);
}

const envSchema = z.object({
  APP_DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "must be a postgresql:// URL",
  }),
  BETTER_AUTH_SECRET: z
    .string({ error: "is required" })
    .min(MIN_SECRET_LENGTH, {
      error: `must be at least ${MIN_SECRET_LENGTH} characters`,
    }),
  // Better Auth would read this by itself and ignore BETTER_AUTH_SECRET.
  BETTER_AUTH_SECRETS: z
    .undefined({ error: "must not be set; use BETTER_AUTH_SECRET" })
    .optional(),
  BETTER_AUTH_URL: z
    .url({
      protocol: /^https?$/,
      error: "must be an http:// or https:// URL",
      abort: true,
    })
    .transform((url) => new URL(url).origin),
  SMTP_URL: z.url({
    protocol: /^smtps?$/,
    error: "must be an smtp:// or smtps:// URL",
  }),
  MAIL_FROM: z.email({ error: "must be an email address" }),
});

const productionEnvSchema = envSchema.refine(
  ({ BETTER_AUTH_URL }) => isSafeInProduction(BETTER_AUTH_URL),
  {
    path: ["BETTER_AUTH_URL"],
    error: "must use https:// in production, except on localhost",
  },
);

export type Env = z.infer<typeof envSchema>;

/** Error messages name the variables but never include their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const schema =
    source.NODE_ENV === "production" ? productionEnvSchema : envSchema;
  const result = schema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map(
    ({ path, message }) => `- ${path.join(".")} ${message}`,
  );
  throw new Error(
    `Invalid environment variables (see .env.example):\n${problems.join("\n")}`,
  );
}
