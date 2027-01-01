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
  /** Shown in place after success. Without it, the signed-in page opens. */
  successMessage?: string;
  /** Tells password managers which saved account the form belongs to. */
  username?: string;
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

/** With cacheComponents, Next.js keeps visited pages and their input mounted. */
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
  successMessage,
  username,
}: AuthFormProps<Schema>): ReactNode {
  const { fieldErrors, formError, isComplete, isPending, handleSubmit } =
    useAuthForm({ schema, send, staysOnPage: Boolean(successMessage) });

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
      {username && (
        <input
          type="text"
          autoComplete="username"
          value={username}
          readOnly
          hidden
        />
      )}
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
      <div>
        <p role="status" className={styles.status}>
          {isComplete && successMessage}
        </p>
        <button type="submit" aria-disabled={isPending}>
          {isPending ? "送信中…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
