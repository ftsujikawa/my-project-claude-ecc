/** Mailpit from compose.yaml, so tests never reach a real mail server. */
export const TEST_SMTP_URL = "smtp://127.0.0.1:1025";

const MAILPIT_API = "http://127.0.0.1:8025/api/v1";
const DELIVERY_TIMEOUT_MS = 5_000;
const POLL_INTERVAL_MS = 50;

interface MailSummary {
  ID: string;
}

async function mailTo(address: string): Promise<MailSummary[]> {
  const query = encodeURIComponent(`to:"${address}"`);
  const response = await fetch(`${MAILPIT_API}/search?query=${query}`);
  return (await response.json()).messages;
}

/** Waits for the given number of mails and returns their texts, newest first. */
export async function receiveMails(
  address: string,
  count: number,
): Promise<string[]> {
  const deadline = Date.now() + DELIVERY_TIMEOUT_MS;
  let mails = await mailTo(address);
  while (mails.length < count && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    mails = await mailTo(address);
  }
  if (mails.length !== count) {
    throw new Error(`Expected ${count} mails, received ${mails.length}`);
  }
  return Promise.all(
    mails.map(async ({ ID }) => {
      const response = await fetch(`${MAILPIT_API}/message/${ID}`);
      return (await response.json()).Text;
    }),
  );
}

export function linkIn(text: string): string {
  const link = /https?:\/\/\S+/.exec(text)?.[0];
  if (!link) throw new Error("The mail contains no link");
  return link;
}
