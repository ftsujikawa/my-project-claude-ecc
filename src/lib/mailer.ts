import { after } from "next/server";
import { createTransport } from "nodemailer";
import { isLocalUrl, parseEnv } from "./env";
import { type MailKind, takeMailQuota } from "./mail-quota";

const SENDER_NAME = "My Project";
const SMTP_TIMEOUT_MS = 10_000;

export interface Mail {
  kind: MailKind;
  to: string;
  subject: string;
  text: string;
}

export function smtpOptions(url: string) {
  return {
    url,
    // Never fall back to plain text, because mails carry sign-in links.
    requireTLS: !isLocalUrl(url),
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  };
}

const env = parseEnv(process.env);
const transport = createTransport(smtpOptions(env.SMTP_URL));

async function send(userId: string, { kind, ...mail }: Mail): Promise<void> {
  try {
    if (!(await takeMailQuota(userId, kind))) {
      console.warn(`Mail limit reached: ${kind}`);
      return;
    }
    await transport.sendMail({
      ...mail,
      from: { name: SENDER_NAME, address: env.MAIL_FROM },
    });
  } catch (error) {
    // SMTP messages can quote the recipient, so only the code is logged.
    const code = error instanceof Error && "code" in error ? error.code : "";
    console.error(`Mail delivery failed: ${code || "unknown error"}`);
  }
}

/**
 * Does not make the caller wait, so response times cannot reveal whether a mail
 * was sent. Delivery is attempted once; failures are only logged.
 */
export function sendMailAfterResponse(userId: string, mail: Mail): void {
  after(() => send(userId, mail));
}
