import { eq } from "drizzle-orm";
import { afterAll, afterEach, expect, test, vi } from "vitest";
import { db, pool } from "@/db/client";
import { user } from "@/db/schema";
import { finishAfterTasks } from "../../test/after-tasks";
import { newUser, signIn, signInNewUser, signUp } from "../../test/auth-client";
import { receiveMails } from "../../test/mailbox";
import { takeMailQuota } from "./mail-quota";

const LIMIT = 3;
const WINDOW_MS = 60 * 60 * 1000;

async function newUserId(): Promise<string> {
  const { email } = await signInNewUser();
  const [{ id }] = await db.select().from(user).where(eq(user.email, email));
  return id;
}

const takeTimes = (count: number, userId: string) =>
  Promise.all(
    Array.from({ length: count }, () => takeMailQuota(userId, "password-reset")),
  );

afterEach(() => vi.useRealTimers());
afterAll(() => pool.end());

test("allows no more than the limit, even at the same time", async () => {
  const userId = await newUserId();

  const results = await takeTimes(10, userId);

  expect(results.filter(Boolean)).toHaveLength(LIMIT);
});

test("counts each user and each kind of mail separately", async () => {
  const [userId, otherId] = [await newUserId(), await newUserId()];
  await takeTimes(LIMIT, userId);

  expect(await takeMailQuota(userId, "password-reset")).toBe(false);
  expect(await takeMailQuota(userId, "already-registered")).toBe(true);
  expect(await takeMailQuota(otherId, "password-reset")).toBe(true);
});

test("starts a new full quota after an hour", async () => {
  const userId = await newUserId();
  await takeTimes(LIMIT, userId);
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + WINDOW_MS + 1000 });

  const results = await takeTimes(LIMIT + 1, userId);

  expect(results.filter(Boolean)).toHaveLength(LIMIT);
});

test("repeated sign-ups and sign-ins cannot flood a mailbox", async () => {
  const stranger = newUser();
  await signUp(stranger);

  for (let count = 0; count < LIMIT + 2; count++) {
    await signUp(stranger);
    await signIn(stranger);
  }

  await finishAfterTasks();
  // Confirmation mails and "already registered" notices, each at the limit.
  await receiveMails(stranger.email, 2 * LIMIT);
});
