import { afterEach, expect, test, vi } from "vitest";
import { logAuthEvent } from "./auth-logger";

afterEach(() => vi.restoreAllMocks());

const SECRET = "session-token-value";
const queryError = () =>
  new Error(`Failed query: select 1 where token = $1\nparams: ${SECRET}`, {
    cause: Object.assign(new Error(`bad value ${SECRET}`), { code: "ECONNREFUSED" }),
  });

test("keeps the query and error code but hides query parameters", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

  logAuthEvent("error", "INTERNAL_SERVER_ERROR", queryError());

  const output = log.mock.calls.flat().join(" ");
  expect(output).toContain("INTERNAL_SERVER_ERROR");
  expect(output).toContain("Failed query: select 1");
  expect(output).toContain("ECONNREFUSED");
  expect(output).not.toContain(SECRET);
});

test("hides query parameters passed as the message itself", () => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => undefined);

  logAuthEvent("warn", queryError().message);

  expect(log.mock.calls.flat().join(" ")).not.toContain(SECRET);
});

test("does not print values that are not errors", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

  logAuthEvent("error", "Something failed", { token: SECRET });

  expect(log.mock.calls.flat().join(" ")).not.toContain(SECRET);
});
