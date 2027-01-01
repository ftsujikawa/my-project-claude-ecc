import { expect, test } from "vitest";
import { contentSecurityPolicy } from "./content-security-policy";

const directive = (policy: string, name: string) =>
  policy.split("; ").find((part) => part.startsWith(`${name} `));

test("only runs scripts that carry the nonce", () => {
  const policy = contentSecurityPolicy("abc", "production");

  expect(directive(policy, "script-src")).toBe(
    "script-src 'self' 'nonce-abc' 'strict-dynamic'",
  );
  expect(directive(policy, "default-src")).toBe("default-src 'self'");
  expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
  expect(policy).not.toContain("unsafe");
});

test("allows what React and the development server need", () => {
  const policy = contentSecurityPolicy("abc", "development");

  expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
  expect(directive(policy, "script-src")).not.toContain("'unsafe-inline'");
  expect(directive(policy, "style-src")).toContain("'unsafe-inline'");
});
