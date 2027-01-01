import nextEnv from "@next/env";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { testDatabaseUrl } from "./test/database";
import { TEST_SMTP_URL } from "./test/mailbox";

nextEnv.loadEnvConfig(process.cwd());

const INTEGRATION_TESTS = "src/**/*.integration.test.ts";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
      include: [
        "src/lib/**/*.ts",
        "src/db/**/*.ts",
        "src/app/api/account/**/*.ts",
        "src/features/**/*.{ts,tsx}",
        "src/proxy.ts",
      ],
      exclude: ["src/**/*.test.{ts,tsx}", "src/db/schema.ts"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: [INTEGRATION_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: [INTEGRATION_TESTS],
          globalSetup: "./test/database.ts",
          setupFiles: "./test/run-after-immediately.ts",
          env: {
            BETTER_AUTH_URL: "http://localhost:3000",
            SMTP_URL: TEST_SMTP_URL,
            MAIL_FROM: "no-reply@example.com",
            ...(process.env.APP_DATABASE_URL && {
              APP_DATABASE_URL: testDatabaseUrl(process.env.APP_DATABASE_URL),
            }),
          },
        },
      },
    ],
  },
});
