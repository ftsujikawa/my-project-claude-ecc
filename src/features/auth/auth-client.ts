import { createAuthClient } from "better-auth/react";

/** Calls the HTTP API, because direct server calls are not rate limited. */
export const authClient = createAuthClient();
