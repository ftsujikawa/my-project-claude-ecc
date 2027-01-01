"use client";

import type { ReactNode } from "react";
import { authClient } from "./auth-client";
import { AuthForm } from "./auth-form";
import { passwordResetRequestSchema } from "./credentials";

const FIELDS = [
  {
    name: "email",
    label: "メールアドレス",
    type: "email",
    autoComplete: "username",
  },
] as const;

export function PasswordResetRequestForm(): ReactNode {
  return (
    <AuthForm
      schema={passwordResetRequestSchema}
      send={(values) => authClient.requestPasswordReset(values)}
      fields={FIELDS}
      submitLabel="メールを送る"
      successMessage="このメールアドレスが登録されている場合は、再設定用のリンクを送りました。続けて申請した場合は、すでに届いているリンクも使えます。届かない場合は、1 時間ほどたってからもう一度申請してください。"
    />
  );
}
