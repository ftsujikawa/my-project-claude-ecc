import { getCurrentAdapter } from "@better-auth/core/context";
import { APIError, BASE_ERROR_CODES } from "@better-auth/core/error";
import type { GenericEndpointContext } from "better-auth";

// Better Auth reads the password hash, spends a while comparing it, and then
// writes without looking again. Someone who knows the old password could use
// that gap to keep access while the owner resets it.

async function hasPassword(
  { context }: GenericEndpointContext,
  userId: string,
  password: string,
): Promise<boolean> {
  const account = await context.internalAdapter.findCredentialAccount(userId);
  if (!account?.password) return false;
  return context.password.verify({ hash: account.password, password });
}

/** Runs inside the transaction that is about to store the new password. */
export async function refuseOutdatedChange(
  _update: unknown,
  ctx: GenericEndpointContext | null,
): Promise<void> {
  const userId = ctx?.context.session?.user.id;
  if (ctx?.path !== "/change-password" || !userId) return;

  // Writing first locks the row, so the password cannot change after the check.
  const adapter = await getCurrentAdapter(ctx.context.adapter);
  await adapter.updateMany({
    model: "account",
    where: [{ field: "userId", value: userId }],
    update: { updatedAt: new Date() },
  });
  if (!(await hasPassword(ctx, userId, ctx.body.currentPassword))) {
    throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_PASSWORD);
  }
}

/**
 * Runs once the session is stored, but before its cookies are sent. A reset
 * that commits after this check deletes the session itself.
 */
export async function refuseOutdatedSignIn(
  session: { userId: string; token: string },
  ctx: GenericEndpointContext | null,
): Promise<void> {
  if (ctx?.path !== "/sign-in/email") return;
  if (await hasPassword(ctx, session.userId, ctx.body.password)) return;

  await ctx.context.internalAdapter.deleteSession(session.token);
  throw APIError.from(
    "UNAUTHORIZED",
    BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD,
  );
}
