import { beforeEach, expect, test, vi } from "vitest";
import { sendMailAfterResponse, smtpOptions } from "./mailer";

const { deferred, sendMail } = vi.hoisted(() => ({
  deferred: [] as (() => Promise<void>)[],
  sendMail: vi.fn(),
}));

vi.mock("next/server", () => ({
  after: (task: () => Promise<void>) => deferred.push(task),
}));
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail }) }));
vi.mock("./env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./env")>()),
  parseEnv: () => ({
    SMTP_URL: "smtp://mail.example.com",
    MAIL_FROM: "no-reply@example.com",
  }),
}));

const MAIL = { to: "user@example.com", subject: "件名", text: "secret-link" };

beforeEach(() => {
  vi.restoreAllMocks();
  sendMail.mockReset();
  deferred.length = 0;
});

test("sends only after the response has finished", async () => {
  sendMailAfterResponse(MAIL);
  expect(sendMail).not.toHaveBeenCalled();

  await deferred[0]();

  expect(sendMail).toHaveBeenCalledWith({
    ...MAIL,
    from: { name: "My Project", address: "no-reply@example.com" },
  });
});

test("logs a failed delivery without the recipient or the content", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  sendMail.mockRejectedValue(
    Object.assign(new Error(`rejected ${MAIL.to} ${MAIL.text}`), {
      code: "EENVELOPE",
    }),
  );

  sendMailAfterResponse(MAIL);
  await deferred[0]();

  const output = log.mock.calls.flat().join(" ");
  expect(output).toContain("EENVELOPE");
  expect(output).not.toContain(MAIL.to);
  expect(output).not.toContain(MAIL.text);
});

test("requires encryption except for a local mail server", () => {
  expect(smtpOptions("smtp://mail.example.com").requireTLS).toBe(true);
  expect(smtpOptions("smtp://127.0.0.1:1025").requireTLS).toBe(false);
});
