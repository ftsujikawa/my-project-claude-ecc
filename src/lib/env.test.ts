import { describe, expect, test } from "vitest";
import { parseEnv } from "./env";

const validEnv = {
  APP_DATABASE_URL: "postgresql://app:pw@localhost:5433/app",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("parseEnv", () => {
  test("returns only the known variables when all are valid", () => {
    const env = parseEnv({ ...validEnv, UNRELATED: "ignored" });

    expect(env).toEqual(validEnv);
  });

  test.each(Object.keys(validEnv))("names %s when it is missing", (name) => {
    const source = { ...validEnv, [name]: undefined };

    expect(() => parseEnv(source)).toThrow(name);
  });

  test("reports every invalid variable at once", () => {
    expect(() => parseEnv({})).toThrow(
      /APP_DATABASE_URL[\s\S]*BETTER_AUTH_SECRET[\s\S]*BETTER_AUTH_URL/,
    );
  });

  test("rejects a secret shorter than 32 characters without leaking it", () => {
    const secret = "short-secret-value";
    const parse = () => parseEnv({ ...validEnv, BETTER_AUTH_SECRET: secret });

    expect(parse).toThrow("BETTER_AUTH_SECRET");
    expect(parse).not.toThrow(secret);
  });

  test("rejects a database URL that is not PostgreSQL", () => {
    const source = { ...validEnv, APP_DATABASE_URL: "mysql://localhost/app" };

    expect(() => parseEnv(source)).toThrow("APP_DATABASE_URL");
  });

  test("rejects an app URL that is not http or https", () => {
    const source = { ...validEnv, BETTER_AUTH_URL: "ftp://localhost" };

    expect(() => parseEnv(source)).toThrow("BETTER_AUTH_URL");
  });
});
