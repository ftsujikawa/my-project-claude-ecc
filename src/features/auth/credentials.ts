import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

const email = z
  .string()
  .trim()
  .max(MAX_EMAIL_LENGTH, {
    error: `メールアドレスは ${MAX_EMAIL_LENGTH} 文字以内で入力してください`,
  })
  .pipe(z.email({ error: "メールアドレスの形式で入力してください" }));

/** The profile is copied into the session cookie, so its size must be bounded. */
export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "名前を入力してください" })
    .max(MAX_NAME_LENGTH, {
      error: `名前は ${MAX_NAME_LENGTH} 文字以内で入力してください`,
    })
    // PostgreSQL rejects NUL and replaces lone surrogates, which would only
    // show for unregistered emails.
    .regex(/^[^\p{Cc}\p{Cs}]*$/u, { error: "名前に使用できない文字が含まれています" }),
  email: email.optional(),
  image: z.null({ error: "画像は設定できません" }).optional(),
});

const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, {
    error: `パスワードは ${MIN_PASSWORD_LENGTH} 文字以上で入力してください`,
  })
  .max(MAX_PASSWORD_LENGTH, {
    error: `パスワードは ${MAX_PASSWORD_LENGTH} 文字以内で入力してください`,
  });

const existingPassword = z
  .string()
  .min(1, { error: "パスワードを入力してください" });

export const signInSchema = z.object({
  email,
  password: existingPassword,
});

export const signUpSchema = z.object({
  name: profileSchema.shape.name,
  email,
  password: newPassword,
});

export const passwordChangeSchema = z.object({
  currentPassword: existingPassword,
  newPassword,
});

export const passwordResetRequestSchema = z.object({ email });

export const passwordResetSchema = z.object({ newPassword });
