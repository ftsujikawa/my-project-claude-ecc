"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { z } from "zod";
import {
  type AuthError,
  authErrorMessage,
  UNAVAILABLE_MESSAGE,
} from "./auth-errors";

type FieldErrors = Readonly<Record<string, string[] | undefined>>;

interface AuthForm {
  fieldErrors: FieldErrors;
  formError: string | null;
  isPending: boolean;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}

function focusFirstInvalidField(
  form: HTMLFormElement,
  errors: FieldErrors,
): void {
  const fields = Array.from(form.elements);
  const invalid = fields.find(
    (field) => field instanceof HTMLInputElement && errors[field.name],
  );
  if (invalid instanceof HTMLInputElement) invalid.focus();
}

/** Validates, sends, and opens the home page once the user is signed in. */
export function useAuthForm<Schema extends z.ZodObject>(
  schema: Schema,
  send: (values: z.infer<Schema>) => Promise<{ error: AuthError | null }>,
): AuthForm {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const form = event.currentTarget;
    const input = schema.safeParse(Object.fromEntries(new FormData(form)));
    const errors: FieldErrors = input.success
      ? {}
      : z.flattenError(input.error).fieldErrors;
    setFormError(null);
    setFieldErrors(errors);
    if (!input.success) return focusFirstInvalidField(form, errors);

    setIsPending(true);
    try {
      const { error } = await send(input.data);
      if (error) return setFormError(authErrorMessage(error));
      // Next.js keeps visited pages mounted, so the password must be cleared.
      form.reset();
      router.replace("/");
      router.refresh();
    } catch {
      setFormError(UNAVAILABLE_MESSAGE);
    } finally {
      setIsPending(false);
    }
  }

  return { fieldErrors, formError, isPending, handleSubmit };
}
