import type { GenericEndpointContext } from "better-auth";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db/client";
import { session, user, verification } from "@/db/schema";

/** Anyone can request links for any address, so this also limits the mails. */
const MAX_ACTIVE_LINKS = 3;

// Password resets are the only verification values this app stores, and their
// value is the user's ID. Anything else stored there has to be told apart here.

/**
 * Better Auth gives its usual answer when this returns false, but sends no
 * mail. The earlier links stay valid, so nobody can lock the owner out.
 */
export async function allowResetLink({
  value: userId,
}: {
  value: string;
}): Promise<false | undefined> {
  const activeLinks = await db.$count(
    verification,
    and(eq(verification.value, userId), gt(verification.expiresAt, new Date())),
  );
  return activeLinks >= MAX_ACTIVE_LINKS ? false : undefined;
}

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
