import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { after } from "next/server";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import { db, pool } from "@/db/client";
import { user, verification } from "@/db/schema";
import {
  newUser,
  openLink,
  postAuth,
  readSession,
  signIn,
  signInNewUser,
  signUp,
} from "../../../test/auth-client";
import { linkIn, receiveMails } from "../../../test/mailbox";

const LINK_LIFETIME_MS = 60 * 60 * 1000;
const MAX_ACTIVE_LINKS = 3;

const requestReset = (email: string, redirectTo?: string) =>
  postAuth("/request-password-reset", { email, redirectTo });

const resetPassword = (token: string, newPassword: string) =>
  postAuth("/reset-password", { token, newPassword });

/** Tells the new mail apart from earlierMails already in the mailbox. */
async function requestLink(email: string, earlierMails = 0): Promise<string> {
  await requestReset(email);
  const [mail] = await receiveMails(email, earlierMails + 1);
  return linkIn(mail);
}

async function tokenFrom(link: string): Promise<string> {
  const page = new URL((await openLink(link))!);
  expect(page.pathname).toBe("/reset-password");
  return page.searchParams.get("token")!;
}

/** signInNewUser leaves its confirmation mail in the mailbox. */
async function confirmedUser() {
  const account = await signInNewUser();
  await receiveMails(account.email, 1);
  return account;
}

afterEach(() => vi.useRealTimers());
afterAll(() => pool.end());

describe("resetting a password", () => {
  test("replaces the password and ends every session", async () => {
    const { email, password, cookies } = await confirmedUser();
    const token = await tokenFrom(await requestLink(email, 1));
    const changed = randomUUID();

    const response = await resetPassword(token, changed);

    expect(response.status).toBe(200);
    expect((await readSession(cookies, true)).response).toBeNull();
    expect((await signIn({ email, password })).status).toBe(401);
    expect((await signIn({ email, password: changed })).status).toBe(200);
  });

  test("a link works once, even when used twice at the same time", async () => {
    const { email } = await confirmedUser();
    const link = await requestLink(email, 1);
    const token = await tokenFrom(link);

    const responses = await Promise.all([
      resetPassword(token, randomUUID()),
      resetPassword(token, randomUUID()),
    ]);

    const statuses = responses.map(({ status }) => status);
    expect(statuses.toSorted()).toEqual([200, 400]);
    expect((await resetPassword(token, randomUUID())).status).toBe(400);
    expect(await openLink(link)).toContain("error=INVALID_TOKEN");
  });

  test("cancels the other links of the same user", async () => {
    const { email } = await confirmedUser();
    const older = await tokenFrom(await requestLink(email, 1));
    const newer = await tokenFrom(await requestLink(email, 2));

    await resetPassword(newer, randomUUID());

    expect((await resetPassword(older, randomUUID())).status).toBe(400);
  });

  test("a password change cancels earlier links", async () => {
    const { email, password, cookies } = await confirmedUser();
    const token = await tokenFrom(await requestLink(email, 1));
    const change = { currentPassword: password, newPassword: randomUUID() };

    expect((await postAuth("/change-password", change, cookies)).status).toBe(
      200,
    );

    expect((await resetPassword(token, randomUUID())).status).toBe(400);
  });

  test("a refused password leaves the link usable", async () => {
    const { email } = await confirmedUser();
    const token = await tokenFrom(await requestLink(email, 1));

    expect((await resetPassword(token, "short")).status).toBe(400);
    expect((await resetPassword(token, randomUUID())).status).toBe(200);
  });

  test("an expired link is refused", async () => {
    const { email, password } = await confirmedUser();
    const link = await requestLink(email, 1);
    const token = await tokenFrom(link);
    vi.useFakeTimers({
      toFake: ["Date"],
      now: Date.now() + LINK_LIFETIME_MS + 1000,
    });

    // Opening the link deletes the expired token, so this has to come first.
    expect((await resetPassword(token, randomUUID())).status).toBe(400);
    expect(await openLink(link)).toContain("error=INVALID_TOKEN");
    vi.useRealTimers();
    expect((await signIn({ email, password })).status).toBe(200);
  });

  test("gives the owner an account that someone else registered", async () => {
    const stranger = newUser();
    await signUp(stranger);
    await receiveMails(stranger.email, 1);
    const changed = randomUUID();

    const token = await tokenFrom(await requestLink(stranger.email, 1));
    await resetPassword(token, changed);

    expect((await signIn(stranger)).status).toBe(401);
    // Receiving the mail already proved who owns the address.
    const owner = { ...stranger, password: changed };
    expect((await signIn(owner)).status).toBe(200);
  });
});

describe("requesting a link", () => {
  test("answers alike for unknown addresses and mails nobody", async () => {
    const { email } = await confirmedUser();
    const known = await requestReset(email);
    vi.mocked(after).mockClear();

    const unknown = await requestReset(newUser().email);

    expect(unknown.status).toBe(known.status);
    expect([...unknown.headers]).toEqual([...known.headers]);
    expect(await unknown.text()).toBe(await known.text());
    expect(after).not.toHaveBeenCalled();
  });

  test("stops mailing at the limit but keeps the earlier links", async () => {
    const { email } = await confirmedUser();
    const first = await requestLink(email, 1);
    const allowed = await requestReset(email);
    await requestReset(email);
    await receiveMails(email, 1 + MAX_ACTIVE_LINKS);
    vi.mocked(after).mockClear();

    const refused = await requestReset(email);

    expect(after).not.toHaveBeenCalled();
    expect(refused.status).toBe(allowed.status);
    expect(await refused.text()).toBe(await allowed.text());
    const token = await tokenFrom(first);
    expect((await resetPassword(token, randomUUID())).status).toBe(200);
  });

  test("mails again once the earlier links have expired", async () => {
    const { email } = await confirmedUser();
    for (let count = 0; count < MAX_ACTIVE_LINKS; count++) {
      await requestReset(email);
    }
    vi.useFakeTimers({
      toFake: ["Date"],
      now: Date.now() + LINK_LIFETIME_MS + 1000,
    });
    vi.mocked(after).mockClear();

    await requestReset(email);

    expect(after).toHaveBeenCalledTimes(1);
  });

  test("does not store a usable token", async () => {
    const { email } = await confirmedUser();
    const token = await tokenFrom(await requestLink(email, 1));
    const [{ id }] = await db.select().from(user).where(eq(user.email, email));

    const stored = await db
      .select()
      .from(verification)
      .where(eq(verification.value, id));

    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  test("the sender cannot choose where the link leads", async () => {
    const { email } = await confirmedUser();

    await requestReset(email, "/account");

    const [mail] = await receiveMails(email, 2);
    const link = new URL(linkIn(mail));
    expect(link.searchParams.get("callbackURL")).toBe("/reset-password");
  });
});
