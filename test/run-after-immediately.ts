import { vi } from "vitest";

// Next.js only runs after() callbacks inside a real request.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn((task: () => Promise<void>) => void task()),
}));
