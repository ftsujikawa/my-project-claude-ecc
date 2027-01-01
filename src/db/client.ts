import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { parseEnv } from "@/lib/env";

export const pool = new Pool({
  connectionString: parseEnv(process.env).APP_DATABASE_URL,
});

// Without a listener, an error on an idle connection would crash the process.
pool.on("error", (error) => {
  console.error("Idle PostgreSQL connection failed:", error.message);
});

export const db = drizzle(pool);
