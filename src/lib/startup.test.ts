import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { exitOnInvalidEnv } from "./startup";

beforeEach(() => {
  vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

test("exits with code 1 and names the problem when a variable is invalid", () => {
  exitOnInvalidEnv({});

  expect(process.exit).toHaveBeenCalledWith(1);
  expect(console.error).toHaveBeenCalledWith(
    expect.stringContaining("BETTER_AUTH_SECRET"),
  );
});

test("keeps running when every variable is valid", () => {
  exitOnInvalidEnv({
    APP_DATABASE_URL: "postgresql://app:pw@localhost:5433/app",
    BETTER_AUTH_SECRET: "x".repeat(32),
    BETTER_AUTH_URL: "http://localhost:3000",
    SMTP_URL: "smtp://127.0.0.1:1025",
    MAIL_FROM: "no-reply@example.com",
  });

  expect(process.exit).not.toHaveBeenCalled();
});
