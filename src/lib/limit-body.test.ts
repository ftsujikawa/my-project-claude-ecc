import { expect, test } from "vitest";
import { limitBody } from "./limit-body";

const URL = "http://localhost:3000/api/auth/sign-in/email";
const MAX_BYTES = 10;

const post = (body?: BodyInit, headers?: HeadersInit) =>
  new Request(URL, { method: "POST", body, headers });

/** Sent in pieces, so the size is not announced in advance. */
function streamed(pieces: number) {
  const progress = { sent: 0, isCancelled: false };
  const body = new ReadableStream({
    pull(controller) {
      if (progress.sent === pieces) return controller.close();
      progress.sent += 1;
      controller.enqueue(new Uint8Array(MAX_BYTES / 2));
    },
    cancel() {
      progress.isCancelled = true;
    },
  });
  const init = { method: "POST", body, duplex: "half" };
  return { request: new Request(URL, init as RequestInit), progress };
}

test("keeps a request that fits", async () => {
  const request = post("1234567890", { "x-forwarded-for": "10.0.0.1" });

  const limited = await limitBody(request, MAX_BYTES);

  expect(await limited?.text()).toBe("1234567890");
  expect(limited?.method).toBe("POST");
  expect(limited?.url).toBe(URL);
  expect(limited?.headers.get("x-forwarded-for")).toBe("10.0.0.1");
});

test("keeps a request without a body", async () => {
  const request = post();

  expect(await limitBody(request, MAX_BYTES)).toBe(request);
});

test("refuses an announced size without reading the body", async () => {
  const request = post("short", { "content-length": "11" });

  expect(await limitBody(request, MAX_BYTES)).toBeNull();
  expect(request.bodyUsed).toBe(false);
});

test("counts bytes, not characters", async () => {
  expect(await limitBody(post("ああああ"), MAX_BYTES)).toBeNull();
});

test("stops reading a body that turns out to be too large", async () => {
  const { request, progress } = streamed(1000);

  expect(await limitBody(request, MAX_BYTES)).toBeNull();
  expect(progress.isCancelled).toBe(true);
  expect(progress.sent).toBeLessThan(10);
});
