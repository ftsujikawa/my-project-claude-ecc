import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { parseEnv } from "@/lib/env";

// pg waits forever by default, which would hang every page that needs the
// database while it is unreachable.
const DATABASE_TIMEOUT_MS = 5_000;

export const pool = new Pool({
  connectionString: parseEnv(process.env).APP_DATABASE_URL,
  connectionTimeoutMillis: DATABASE_TIMEOUT_MS,
  query_timeout: DATABASE_TIMEOUT_MS,
});

// Without a listener, an error on an idle connection would crash the process.
pool.on("error", (error) => {
  console.error("Idle PostgreSQL connection failed:", error.message);
});

export const db = drizzle(pool);
