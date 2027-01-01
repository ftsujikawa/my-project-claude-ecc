import type { GenericEndpointContext } from "better-auth";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { session, user, verification } from "@/db/schema";

// Password resets are the only verification values this app stores, and their
// value is the user's ID. Anything else stored there has to be told apart here.

/** Links from before a password change must not be able to undo it. */
export async function cancelResetLinks(
  _updated: unknown,
  ctx: GenericEndpointContext | null,
): Promise<void> {
  const userId = ctx?.context.session?.user.id;
  if (ctx?.path !== "/change-password" || !userId) return;
  await db.delete(verification).where(eq(verification.value, userId));
}

/**
 * Runs after Better Auth has stored the password and deleted the sessions.
 * Only the owner of the address could open the link, so it is confirmed.
 */
export async function finishPasswordReset(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(verification).where(eq(verification.value, userId));
    // Again, for sign-ins that were still in progress the first time.
    await tx.delete(session).where(eq(session.userId, userId));
    await tx
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.id, userId));
  });
}
