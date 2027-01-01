import { sql } from "drizzle-orm";
import { db, pool } from "@/db/client";

const WAIT_TIMEOUT_MS = 4_000;
const POLL_INTERVAL_MS = 20;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

interface Race {
  /** Locks the rows that the request has to wait for. */
  lock: (tx: Transaction) => Promise<unknown>;
  request: () => Promise<Response>;
  /** Runs while the request waits. Changes in tx are committed afterwards. */
  meanwhile: (tx: Transaction) => Promise<unknown>;
}

async function waitUntilBlocking(pid: number): Promise<void> {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { rowCount } = await pool.query(
      "select 1 from pg_stat_activity where $1 = any(pg_blocking_pids(pid))",
      [pid],
    );
    if (rowCount) return;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error("The request never waited for the locked rows");
}

/** Pauses a request at a database lock, so that a race always happens. */
export async function race(steps: Race): Promise<Response> {
  const { response } = await db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ pid: number }>(
      sql`select pg_backend_pid() as pid`,
    );
    await steps.lock(tx);
    const response = steps.request();
    await waitUntilBlocking(rows[0].pid);
    await steps.meanwhile(tx);
    // Wrapped, because the request can only finish after this commits.
    return { response };
  });
  return response;
}
