"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useLayoutEffect, useState } from "react";
import { z } from "zod";
import {
  type AuthError,
  authErrorMessage,
  UNAVAILABLE_MESSAGE,
} from "./auth-errors";

const SIGNED_IN_PATH = "/signed-in";

type FieldErrors = Readonly<Record<string, string[] | undefined>>;

interface AuthForm {
  fieldErrors: FieldErrors;
  formError: string | null;
  isComplete: boolean;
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

interface AuthFormOptions<Schema extends z.ZodObject> {
  schema: Schema;
  send: (values: z.infer<Schema>) => Promise<{ error: AuthError | null }>;
  /** Stay on the page after success instead of opening the signed-in page. */
  staysOnPage: boolean;
}

/** Validates and sends a form, then clears it once the server accepts it. */
export function useAuthForm<Schema extends z.ZodObject>(
  { schema, send, staysOnPage }: AuthFormOptions<Schema>,
): AuthForm {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [isPending, setIsPending] = useState(false);

  // Next.js keeps the page mounted after navigation, so old messages would
  // still be there on the next visit. This cleanup runs when it is hidden.
  useLayoutEffect(
    () => () => {
      setFieldErrors({});
      setFormError(null);
      setIsComplete(false);
    },
    [],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const form = event.currentTarget;
    const input = schema.safeParse(Object.fromEntries(new FormData(form)));
    const errors: FieldErrors = input.success
      ? {}
      : z.flattenError(input.error).fieldErrors;
    setFormError(null);
    setIsComplete(false);
    setFieldErrors(errors);
    if (!input.success) return focusFirstInvalidField(form, errors);

    setIsPending(true);
    try {
      const { error } = await send(input.data);
      if (error) return setFormError(authErrorMessage(error));
      // Next.js keeps visited pages mounted, so the password must be cleared.
      form.reset();
      if (staysOnPage) return setIsComplete(true);
      router.replace(SIGNED_IN_PATH);
      router.refresh();
    } catch {
      setFormError(UNAVAILABLE_MESSAGE);
    } finally {
      setIsPending(false);
    }
  }

  return { fieldErrors, formError, isComplete, isPending, handleSubmit };
}
