"use client";

import { type ReactNode, useId } from "react";
import type { z } from "zod";
import type { AuthError } from "./auth-errors";
import styles from "./auth.module.css";
import { useAuthForm } from "./use-auth-form";

interface Field {
  name: string;
  label: string;
  type: "text" | "email" | "password";
  autoComplete: string;
  hint?: string;
}

interface AuthFormProps<Schema extends z.ZodObject> {
  schema: Schema;
  send: (values: z.infer<Schema>) => Promise<{ error: AuthError | null }>;
  fields: readonly Field[];
  submitLabel: string;
}

interface TextFieldProps {
  field: Field;
  error?: string;
}

function TextField({ field, error }: TextFieldProps): ReactNode {
  const { label, hint, ...inputProps } = field;
  const id = useId();
  const hintId = hint && `${id}-hint`;
  const errorId = error && `${id}-error`;

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={[errorId, hintId].filter(Boolean).join(" ") || undefined}
      />
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Next.js keeps pages mounted after navigation, along with their input. */
function clearPasswordsOnHide(form: HTMLFormElement): () => void {
  return () => {
    const passwords = form.querySelectorAll<HTMLInputElement>(
      'input[type="password"]',
    );
    for (const input of passwords) input.value = "";
  };
}

export function AuthForm<Schema extends z.ZodObject>({
  schema,
  send,
  fields,
  submitLabel,
}: AuthFormProps<Schema>): ReactNode {
  const { fieldErrors, formError, isPending, handleSubmit } = useAuthForm(
    schema,
    send,
  );

  return (
    // method="post" keeps the password out of the URL if the form is submitted
    // before JavaScript has loaded.
    <form
      ref={clearPasswordsOnHide}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className={styles.form}
    >
      {fields.map((field) => (
        <TextField
          key={field.name}
          field={field}
          error={fieldErrors[field.name]?.[0]}
        />
      ))}
      {formError && (
        <p role="alert" className={styles.error}>
          {formError}
        </p>
      )}
      <button type="submit" aria-disabled={isPending}>
        {isPending ? "送信中…" : submitLabel}
      </button>
    </form>
  );
}
