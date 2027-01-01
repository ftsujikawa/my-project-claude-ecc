"use client";

import type { ReactNode } from "react";
import { authClient } from "./auth-client";
import { AuthForm } from "./auth-form";
import { MIN_PASSWORD_LENGTH, passwordResetSchema } from "./credentials";

const FIELDS = [
  {
    name: "newPassword",
    label: "新しいパスワード",
    type: "password",
    autoComplete: "new-password",
    hint: `${MIN_PASSWORD_LENGTH} 文字以上`,
  },
] as const;

interface PasswordResetFormProps {
  token: string;
}

export function PasswordResetForm({
  token,
}: PasswordResetFormProps): ReactNode {
  return (
    <AuthForm
      schema={passwordResetSchema}
      send={(values) => authClient.resetPassword({ ...values, token })}
      fields={FIELDS}
      submitLabel="再設定する"
      successMessage="パスワードを再設定しました。新しいパスワードでログインしてください。ログイン中の端末は、すべて 5 分以内にログアウトされます。"
    />
  );
}
