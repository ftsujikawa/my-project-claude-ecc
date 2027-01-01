import { z } from "zod";

const MIN_SECRET_LENGTH = 32;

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
  BETTER_AUTH_URL: z.url({
    protocol: /^https?$/,
    error: "must be an http:// or https:// URL",
  }),
});

export type Env = z.infer<typeof envSchema>;

/** Error messages name the variables but never include their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map(
    ({ path, message }) => `- ${path.join(".")} ${message}`,
  );
  throw new Error(
    `Invalid environment variables (see .env.example):\n${problems.join("\n")}`,
  );
}
