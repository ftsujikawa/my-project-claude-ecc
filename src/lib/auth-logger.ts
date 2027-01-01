type AuthLogLevel = "debug" | "info" | "warn" | "error";

/** Drizzle appends bound values, such as tokens and password hashes. */
function hideQueryParams(text: string): string {
  return text.replace(/\nparams:[\s\S]*$/, "\nparams: [hidden]");
}

function describeError(error: Error): string {
  const code = "code" in error ? ` (${String(error.code)})` : "";
  const summary = `${error.name}${code}`;
  const cause =
    error.cause instanceof Error
      ? `\ncaused by ${describeError(error.cause)}`
      : "";
  // Driver messages can quote user input, so only Drizzle's own is kept.
  const query = error.message.startsWith("Failed query:")
    ? `: ${hideQueryParams(error.message)}`
    : "";
  return `${summary}${query}${cause}`;
}

/** Better Auth log handler that keeps secrets and personal data out of logs. */
export function logAuthEvent(
  level: AuthLogLevel,
  message: string,
  ...details: unknown[]
): void {
  const described = details.map((detail) =>
    detail instanceof Error ? describeError(detail) : `[${typeof detail}]`,
  );
  console[level](
    [`[Better Auth] ${hideQueryParams(message)}`, ...described].join("\n"),
  );
}
