"use client";

import type { ReactNode } from "react";
import { authClient } from "./auth-client";
import { AuthForm } from "./auth-form";
import { MIN_PASSWORD_LENGTH, passwordChangeSchema } from "./credentials";

const FIELDS = [
  {
    name: "currentPassword",
    label: "現在のパスワード",
    type: "password",
    autoComplete: "current-password",
  },
  {
    name: "newPassword",
    label: "新しいパスワード",
    type: "password",
    autoComplete: "new-password",
    hint: `${MIN_PASSWORD_LENGTH} 文字以上`,
  },
] as const;

interface PasswordChangeFormProps {
  email: string;
}

export function PasswordChangeForm({
  email,
}: PasswordChangeFormProps): ReactNode {
  return (
    <AuthForm
      schema={passwordChangeSchema}
      send={(values) =>
        authClient.changePassword({ ...values, revokeOtherSessions: true })
      }
      fields={FIELDS}
      username={email}
      submitLabel="変更する"
      successMessage="パスワードを変更しました。ほかの端末は 5 分以内にログアウトされます。"
    />
  );
}
