import { after } from "next/server";
import { vi } from "vitest";

/** Waits for the work that was deferred until after the responses. */
export async function finishAfterTasks(): Promise<void> {
  await Promise.all(vi.mocked(after).mock.results.map(({ value }) => value));
}
