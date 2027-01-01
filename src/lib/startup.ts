import { parseEnv } from "./env";

/** Next.js keeps serving 500s if startup throws, so exit explicitly instead. */
export function exitOnInvalidEnv(
  source: Record<string, string | undefined>,
): void {
  try {
    parseEnv(source);
  } catch (error) {
    console.error(String(error));
    process.exit(1);
  }
}
