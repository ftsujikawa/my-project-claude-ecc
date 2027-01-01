import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";
import { testDatabaseUrl } from "./test/database";
import { TEST_SMTP_URL } from "./test/mailbox";

loadEnvConfig(process.cwd());

// Not 3000, so a running development server is never mistaken for this one.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./test/database.ts",
  fullyParallel: true,
  timeout: 15_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    env: {
      APP_DATABASE_URL: testDatabaseUrl(process.env.APP_DATABASE_URL),
      BETTER_AUTH_URL: BASE_URL,
      SMTP_URL: TEST_SMTP_URL,
      MAIL_FROM: "no-reply@example.com",
    },
  },
});
