import { beforeEach, expect, test, vi } from "vitest";
import { sendMailAfterResponse, smtpOptions } from "./mailer";

const { deferred, sendMail, takeMailQuota } = vi.hoisted(() => ({
  takeMailQuota: vi.fn(),
  deferred: [] as (() => Promise<void>)[],
  sendMail: vi.fn(),
}));

vi.mock("next/server", () => ({
  after: (task: () => Promise<void>) => deferred.push(task),
}));
vi.mock("./mail-quota", () => ({ takeMailQuota }));
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail }) }));
vi.mock("./env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./env")>()),
  parseEnv: () => ({
    SMTP_URL: "smtp://mail.example.com",
    MAIL_FROM: "no-reply@example.com",
  }),
}));

const USER_ID = "user-id";
const CONTENT = {
  to: "user@example.com",
  subject: "件名",
  text: "secret-link",
};
const MAIL = { ...CONTENT, kind: "password-reset" } as const;

beforeEach(() => {
  vi.restoreAllMocks();
  sendMail.mockReset();
  takeMailQuota.mockReset().mockResolvedValue(true);
  deferred.length = 0;
});

test("sends only after the response has finished", async () => {
  sendMailAfterResponse(USER_ID, MAIL);
  expect(sendMail).not.toHaveBeenCalled();

  await deferred[0]();

  expect(sendMail).toHaveBeenCalledWith({
    ...CONTENT,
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

  sendMailAfterResponse(USER_ID, MAIL);
  await deferred[0]();

  const output = log.mock.calls.flat().join(" ");
  expect(output).toContain("EENVELOPE");
  expect(output).not.toContain(MAIL.to);
  expect(output).not.toContain(MAIL.text);
});

test("sends nothing once the user's quota is used up", async () => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  takeMailQuota.mockResolvedValue(false);

  sendMailAfterResponse(USER_ID, MAIL);
  await deferred[0]();

  expect(takeMailQuota).toHaveBeenCalledWith(USER_ID, MAIL.kind);
  expect(sendMail).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith("Mail limit reached: password-reset");
});

test("sends nothing when the quota cannot be checked", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  takeMailQuota.mockRejectedValue(new Error("database down"));

  sendMailAfterResponse(USER_ID, MAIL);
  await deferred[0]();

  expect(sendMail).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalled();
});

test("requires encryption except for a local mail server", () => {
  expect(smtpOptions("smtp://mail.example.com").requireTLS).toBe(true);
  expect(smtpOptions("smtp://127.0.0.1:1025").requireTLS).toBe(false);
});

test("a failed delivery still counts towards the quota", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  sendMail.mockRejectedValue(new Error("refused"));

  sendMailAfterResponse(USER_ID, MAIL);
  await deferred[0]();

  expect(takeMailQuota).toHaveBeenCalledOnce();
  const [counted] = takeMailQuota.mock.invocationCallOrder;
  const [sent] = sendMail.mock.invocationCallOrder;
  expect(counted).toBeLessThan(sent);
});
