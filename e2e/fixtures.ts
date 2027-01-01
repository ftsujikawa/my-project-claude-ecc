import { randomInt, randomUUID } from "node:crypto";
import { test as base } from "@playwright/test";

const randomOctet = () => randomInt(1, 255);

/** Each test gets its own client IP, because sign-in and sign-up are limited. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    const ip = [10, randomOctet(), randomOctet(), randomOctet()].join(".");
    await provide({ "x-forwarded-for": ip });
  },
});

export const newUser = () => ({
  name: "テスト利用者",
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
});

export { expect, type Page } from "@playwright/test";
