"use client";

import type { ReactNode } from "react";
import { authClient } from "./auth-client";
import { AuthForm } from "./auth-form";
import { signInSchema } from "./credentials";

const FIELDS = [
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
    autoComplete: "current-password",
  },
] as const;

export function SignInForm(): ReactNode {
  return (
    <AuthForm
      schema={signInSchema}
      send={(values) => authClient.signIn.email(values)}
      fields={FIELDS}
      submitLabel="ログイン"
    />
  );
}
