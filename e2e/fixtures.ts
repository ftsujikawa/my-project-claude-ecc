import { randomInt, randomUUID } from "node:crypto";
import { type APIRequestContext, expect, test as base } from "@playwright/test";
import { linkIn, receiveMails } from "../test/mailbox";

const randomOctet = () => randomInt(1, 255);

/** Sign-in and sign-up are limited per IP, so each device needs its own. */
export function newClientIp(): Record<string, string> {
  const ip = [10, randomOctet(), randomOctet(), randomOctet()].join(".");
  return { "x-forwarded-for": ip };
}

export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => provide(newClientIp()),
});

export const newUser = () => ({
  name: "テスト利用者",
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
});

export type User = ReturnType<typeof newUser>;

export async function confirmEmail(
  request: APIRequestContext,
  { email }: User,
): Promise<void> {
  const [mail] = await receiveMails(email, 1);
  const response = await request.get(linkIn(mail));
  expect(response.url()).toMatch(/\/email-verified\?verified=1$/);
}

/** Registers and confirms a user, and signs the browser in, without the UI. */
export async function signInNewUser(
  request: APIRequestContext,
  origin: string,
): Promise<User> {
  const user = newUser();
  const headers = { origin };
  await request.post("/api/auth/sign-up/email", { headers, data: user });
  await confirmEmail(request, user);
  const { email, password } = user;
  const signIn = await request.post("/api/auth/sign-in/email", {
    headers,
    data: { email, password },
  });
  expect(signIn.ok()).toBe(true);
  return user;
}

export { expect, type Page } from "@playwright/test";
