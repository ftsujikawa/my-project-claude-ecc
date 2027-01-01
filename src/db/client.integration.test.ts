import { sql } from "drizzle-orm";
import { afterAll, expect, test, vi } from "vitest";
import { db, pool } from "./client";

afterAll(() => pool.end());

test("runs a query against the local PostgreSQL database", async () => {
  const result = await db.execute(sql`select 1 as value`);

  expect(result.rows).toEqual([{ value: 1 }]);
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
