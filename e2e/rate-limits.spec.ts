import type { APIRequestContext } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseUrl } from "../test/database";
import { expect, newClientIp, newUser, test } from "./fixtures";

const MAX_ATTEMPTS = 3;
const TOO_MANY_REQUESTS = 429;

async function storedCount(key: string): Promise<number | undefined> {
  const connectionString = testDatabaseUrl(process.env.APP_DATABASE_URL);
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const sql = "select count from rate_limit where key = $1";
    return (await client.query(sql, [key])).rows[0]?.count;
  } finally {
    await client.end();
  }
}

const LIMITED = [
  { path: "/sign-up/email", windowSeconds: 10, body: () => newUser() },
  {
    path: "/change-password",
    windowSeconds: 10,
    body: () => ({ currentPassword: "x", newPassword: newUser().password }),
  },
  {
    path: "/request-password-reset",
    windowSeconds: 60,
    body: () => ({ email: newUser().email }),
  },
];

for (const { path, windowSeconds, body } of LIMITED) {
  test(`${path} is limited per address, for all servers`, async ({
    request,
    baseURL,
  }) => {
    const clientIp = newClientIp();
    const send = (from: Record<string, string>, api: APIRequestContext) =>
      api.post(`/api/auth${path}`, {
        headers: { origin: baseURL!, ...from },
        data: body(),
      });

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const response = await send(clientIp, request);
      expect(response.status()).not.toBe(TOO_MANY_REQUESTS);
    }
    const refused = await send(clientIp, request);

    expect(refused.status()).toBe(TOO_MANY_REQUESTS);
    const retryAfter = Number(refused.headers()["x-retry-after"]);
    expect(retryAfter).toBeGreaterThan(windowSeconds - 10);
    expect(retryAfter).toBeLessThanOrEqual(windowSeconds);
    // Other servers read the same count.
    const key = `${clientIp["x-forwarded-for"]}|${path}`;
    expect(await storedCount(key)).toBe(MAX_ATTEMPTS);
    const other = await send(newClientIp(), request);
    expect(other.status()).not.toBe(TOO_MANY_REQUESTS);
  });
}
