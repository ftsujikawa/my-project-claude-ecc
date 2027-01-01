import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";

const TEST_DATABASE = "app_test";

/** Same server as development, but a separate database that tests may fill. */
export function testDatabaseUrl(databaseUrl: string | undefined): string {
  if (!databaseUrl) {
    throw new Error("APP_DATABASE_URL is not set. Create .env first.");
  }
  const url = new URL(databaseUrl);
  url.pathname = `/${TEST_DATABASE}`;
  return url.href;
}

async function createDatabaseIfMissing(databaseUrl: string): Promise<void> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      "select 1 from pg_database where datname = $1",
      [TEST_DATABASE],
    );
    if (!rowCount) await client.query(`create database ${TEST_DATABASE}`);
  } finally {
    await client.end();
  }
}

/** Global setup for Vitest and Playwright. */
export default async function prepareTestDatabase(): Promise<void> {
  const databaseUrl = process.env.APP_DATABASE_URL;
  const testUrl = testDatabaseUrl(databaseUrl);
  await createDatabaseIfMissing(databaseUrl!);

  const pool = new Pool({ connectionString: testUrl });
  try {
    await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }
}
