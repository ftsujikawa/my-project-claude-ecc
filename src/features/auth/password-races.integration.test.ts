import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { afterAll, expect, test } from "vitest";
import { db, pool } from "@/db/client";
import { account, user } from "@/db/schema";
import {
  openLink,
  postAuth,
  readSession,
  receivedCookies,
  SESSION_TOKEN,
  signIn,
  signInNewUser,
} from "../../../test/auth-client";
import { linkIn, receiveMails } from "../../../test/mailbox";
import { race } from "../../../test/row-lock";

async function userWithId() {
  const created = await signInNewUser();
  const [{ id }] = await db
    .select()
    .from(user)
    .where(eq(user.email, created.email));
  return { ...created, id };
}

async function resetToken(email: string): Promise<string> {
  await postAuth("/request-password-reset", { email });
  const [mail] = await receiveMails(email, 2);
  const page = await openLink(linkIn(mail));
  return new URL(page!).searchParams.get("token")!;
}

afterAll(() => pool.end());

test("a password change cannot undo a reset that finished first", async () => {
  const { id, email, password, cookies } = await userWithId();
  const ownersPassword = randomUUID();
  const hash = await hashPassword(ownersPassword);
  const strangersPassword = randomUUID();

  const response = await race({
    lock: (tx) =>
      tx.select().from(account).where(eq(account.userId, id)).for("update"),
    request: () =>
      postAuth(
        "/change-password",
        {
          currentPassword: password,
          newPassword: strangersPassword,
          revokeOtherSessions: true,
        },
        cookies,
      ),
    meanwhile: (tx) =>
      tx
        .update(account)
        .set({ password: hash })
        .where(eq(account.userId, id)),
  });

  expect(response.status).toBe(400);
  expect(receivedCookies(response.headers)).not.toHaveProperty(SESSION_TOKEN);
  expect((await signIn({ email, password: strangersPassword })).status).toBe(
    401,
  );
  expect((await signIn({ email, password: ownersPassword })).status).toBe(200);
});

test("a sign-in with the old password fails if a reset overtakes it", async () => {
  const { id, email, password } = await userWithId();
  const hash = await hashPassword(randomUUID());

  const response = await race({
    // A new session refers to its user, so creating it waits for this row.
    lock: (tx) => tx.select().from(user).where(eq(user.id, id)).for("update"),
    request: () => signIn({ email, password }),
    meanwhile: (tx) =>
      tx
        .update(account)
        .set({ password: hash })
        .where(eq(account.userId, id)),
  });

  expect(response.status).toBe(401);
  expect(response.headers.getSetCookie()).toEqual([]);
});

test("a reset ends a session that was created while it was running", async () => {
  const { id, email, password } = await userWithId();
  const token = await resetToken(email);
  const late: Response[] = [];

  const response = await race({
    lock: (tx) =>
      tx.select().from(account).where(eq(account.userId, id)).for("update"),
    request: () =>
      postAuth("/reset-password", { token, newPassword: randomUUID() }),
    meanwhile: async () => late.push(await signIn({ email, password })),
  });

  expect(response.status).toBe(200);
  expect(late[0].status).toBe(200);
  const session = await readSession(receivedCookies(late[0].headers), true);
  expect(session.response).toBeNull();
});
