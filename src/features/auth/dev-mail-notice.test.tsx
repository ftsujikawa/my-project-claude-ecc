// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { DevMailNotice } from "./dev-mail-notice";

const env = vi.hoisted(() => ({ SMTP_URL: "" }));
vi.mock("@/lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/env")>()),
  parseEnv: () => env,
}));

const LOCAL = "smtp://127.0.0.1:1025";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

test("links to the mail catcher during development", () => {
  vi.stubEnv("NODE_ENV", "development");
  env.SMTP_URL = LOCAL;

  render(<DevMailNotice />);

  const link = screen.getByRole("link", { name: /受信ツール/ });
  expect(link.getAttribute("href")).toBe("http://127.0.0.1:8025");
});

test.each([
  ["in production", "production", LOCAL],
  ["when mails are really sent", "development", "smtps://mail.example.com"],
])("shows nothing %s", (_case, nodeEnv, smtpUrl) => {
  vi.stubEnv("NODE_ENV", nodeEnv);
  env.SMTP_URL = smtpUrl;

  const { container } = render(<DevMailNotice />);

  expect(container.innerHTML).toBe("");
});
