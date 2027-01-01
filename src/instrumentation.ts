/** Runs once before the server accepts requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { exitOnInvalidEnv } = await import("@/lib/startup");
    exitOnInvalidEnv(process.env);
  }
}
