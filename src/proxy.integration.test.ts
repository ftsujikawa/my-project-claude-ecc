import { NextRequest } from "next/server";
import { afterAll, afterEach, expect, test, vi } from "vitest";
import { pool } from "@/db/client";
import { auth } from "@/lib/auth";
import {
  type Cookies,
  cookieHeader,
  receivedCookies,
  SESSION_JWT,
  SESSION_TOKEN,
  signInNewUser,
} from "../test/auth-client";
import { proxy } from "./proxy";

const pageRequest = (cookies: Cookies) =>
  new NextRequest("http://localhost:3000/", {
    headers: { cookie: cookieHeader(cookies) },
  });

afterEach(() => vi.restoreAllMocks());
afterAll(() => pool.end());

test("adds a new JWT to a page response when the old one is gone", async () => {
  const { cookies } = await signInNewUser();

  const response = await proxy(
    pageRequest({ [SESSION_TOKEN]: cookies[SESSION_TOKEN] }),
  );

  expect(receivedCookies(response.headers)[SESSION_JWT]).toBeDefined();
});

test("leaves cookies alone while the JWT is valid", async () => {
  const { cookies } = await signInNewUser();

  const response = await proxy(pageRequest(cookies));

  expect(response.headers.getSetCookie()).toEqual([]);
});

test("skips the session lookup for visitors without a session", async () => {
  const getSession = vi.spyOn(auth.api, "getSession");

  const response = await proxy(pageRequest({}));

  expect(getSession).not.toHaveBeenCalled();
  expect(response.headers.getSetCookie()).toEqual([]);
});

test("still serves the page when the session lookup fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(auth.api, "getSession").mockRejectedValue(new Error("db down"));

  const response = await proxy(pageRequest({ [SESSION_TOKEN]: "token" }));

  expect(response.status).toBe(200);
  expect(log).toHaveBeenCalledWith("Session refresh failed:", "db down");
});

const CSP = "content-security-policy";

test("gives every response its own nonce and passes it to Next.js", async () => {
  const [first, second] = await Promise.all([
    proxy(pageRequest({})),
    proxy(pageRequest({})),
  ]);

  const policy = first.headers.get(CSP);
  expect(policy).toMatch(/'nonce-[A-Za-z0-9+/=]{20,}'/);
  expect(first.headers.get(`x-middleware-request-${CSP}`)).toBe(policy);
  expect(second.headers.get(CSP)).not.toBe(policy);
});

test("ignores a policy sent by the visitor", async () => {
  const request = new NextRequest("http://localhost:3000/", {
    headers: { [CSP]: "script-src 'nonce-chosen-by-attacker'" },
  });

  const { headers } = await proxy(request);

  expect(JSON.stringify([...headers])).not.toContain("chosen-by-attacker");
});
