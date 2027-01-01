/** Limits what a script could do if someone managed to inject one. */
export function contentSecurityPolicy(
  nonce: string,
  nodeEnv: string | undefined,
): string {
  // React rebuilds server errors with eval, and styles are injected on edits.
  const isDevelopment = nodeEnv === "development";
  const evalSource = isDevelopment ? " 'unsafe-eval'" : "";
  const inlineStyles = isDevelopment ? " 'unsafe-inline'" : "";

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalSource}`,
    `style-src 'self'${inlineStyles}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
