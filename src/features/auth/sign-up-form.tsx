"use client";

import type { ReactNode } from "react";
import { authClient } from "./auth-client";
import { AuthForm } from "./auth-form";
import { MIN_PASSWORD_LENGTH, signUpSchema } from "./credentials";

const FIELDS = [
  { name: "name", label: "名前", type: "text", autoComplete: "name" },
  {
    name: "email",
    label: "メールアドレス",
    type: "email",
    autoComplete: "username",
  },
  {
    name: "password",
    label: "パスワード",
    type: "password",
    autoComplete: "new-password",
    hint: `${MIN_PASSWORD_LENGTH} 文字以上`,
  },
] as const;

export function SignUpForm(): ReactNode {
  return (
    <AuthForm
      schema={signUpSchema}
      send={(values) => authClient.signUp.email(values)}
      fields={FIELDS}
      submitLabel="登録する"
      successMessage="確認メールを送りました。メール内のリンクを開いて、登録を完了してください。"
    />
  );
}
