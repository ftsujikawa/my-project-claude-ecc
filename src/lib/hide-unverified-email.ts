import type { BetterAuthPlugin } from "better-auth";
import { APIError, BASE_ERROR_CODES } from "@better-auth/core/error";

const FORBIDDEN = 403;

async function isUnverifiedEmail(response: Response): Promise<boolean> {
  if (response.status !== FORBIDDEN) return false;
  const body = await response.clone().json();
  return body?.code === BASE_ERROR_CODES.EMAIL_NOT_VERIFIED.code;
}

/**
 * Answers as for a wrong password. Signing up and then signing in with the same
 * password would otherwise reveal whether the email was already registered.
 *
 * An after hook cannot do this: it replaces the body but keeps the status.
 */
export const hideUnverifiedEmail = {
  id: "hide-unverified-email",
  onResponse: async (response) => {
    if (!(await isUnverifiedEmail(response))) return;

    const { body, status, statusCode } = APIError.from(
      "UNAUTHORIZED",
      BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD,
    );
    return {
      response: new Response(JSON.stringify(body), {
        status: statusCode,
        statusText: String(status),
        headers: response.headers,
      }),
    };
  },
} satisfies BetterAuthPlugin;
