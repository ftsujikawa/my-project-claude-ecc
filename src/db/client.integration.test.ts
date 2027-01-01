import { sql } from "drizzle-orm";
import { afterAll, expect, test, vi } from "vitest";
import { db, pool } from "./client";

afterAll(() => pool.end());

test("runs a query against the local PostgreSQL database", async () => {
  const result = await db.execute(sql`select 1 as value`);

  expect(result.rows).toEqual([{ value: 1 }]);
});

test("gives up on a stalled query instead of waiting forever", async () => {
  await expect(db.execute(sql`select pg_sleep(8)`)).rejects.toMatchObject({
    cause: { message: expect.stringMatching(/timeout/i) },
  });
}, 7_000);

test("limits how long a caller waits for a connection", () => {
  expect(pool.options.connectionTimeoutMillis).toBe(5_000);
});

test("logs an idle connection failure instead of crashing", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const client = await pool.connect();
  client.release();

  pool.emit("error", new Error("connection lost"), client);

  expect(log).toHaveBeenCalledWith(
    expect.stringContaining("PostgreSQL"),
    "connection lost",
  );
  log.mockRestore();
});
