import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import { pool } from "@/db/client";
import { auth } from "@/lib/auth";
import { postAuth } from "../../../test/auth-client";
import { linkIn, receiveMails } from "../../../test/mailbox";

const VERIFIED_PAGE = "/email-verified?verified=1";
const LINK_LIFETIME_MS = 60 * 60 * 1000;

const newUser = () => ({
  email: `${randomUUID()}@example.com`,
  password: randomUUID(),
  name: "Test",
});
type User = ReturnType<typeof newUser>;

const signUp = (body: object) => postAuth("/sign-up/email", body);
const signIn = ({ email, password }: User) =>
  postAuth("/sign-in/email", { email, password });

async function open(link: string): Promise<string | null> {
  const response = await auth.handler(new Request(link));
  return response.headers.get("location");
}

async function signUpAndGetLink(body: User): Promise<string> {
  await signUp(body);
  const [mail] = await receiveMails(body.email, 1);
  return linkIn(mail);
}

afterEach(() => vi.useRealTimers());
afterAll(() => pool.end());

describe("confirming an email address", () => {
  test("sign-in only works after the mailed link is opened", async () => {
    const user = newUser();
    const response = await signUp(user);
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toEqual([]);
    const [mail] = await receiveMails(user.email, 1);

    const before = await signIn(user);
    const wrongPassword = await signIn({ ...user, password: randomUUID() });
    // A different answer would tell strangers that the address was still free
    // when they signed up with it.
    expect(before.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(before.statusText).toBe(wrongPassword.statusText);
    expect([...before.headers]).toEqual([...wrongPassword.headers]);
    expect(await before.text()).toBe(await wrongPassword.text());

    expect(await open(linkIn(mail))).toBe(VERIFIED_PAGE);
    expect((await signIn(user)).status).toBe(200);
  });

  test("an unconfirmed sign-in sends a new link", async () => {
    const user = newUser();
    await signUp(user);
    await receiveMails(user.email, 1);

    await signIn(user);

    const [newest] = await receiveMails(user.email, 2);
    expect(await open(linkIn(newest))).toBe(VERIFIED_PAGE);
  });

  test("a wrong password does not send another mail", async () => {
    const user = newUser();
    await signUp(user);
    vi.mocked(after).mockClear();

    const response = await signIn({ ...user, password: randomUUID() });

    expect(response.status).toBe(401);
    expect(after).not.toHaveBeenCalled();
  });

  test("an expired link does not confirm the address", async () => {
    const user = newUser();
    const link = await signUpAndGetLink(user);
    vi.useFakeTimers({
      toFake: ["Date"],
      now: Date.now() + LINK_LIFETIME_MS + 1000,
    });

    expect(await open(link)).toBe(`${VERIFIED_PAGE}&error=TOKEN_EXPIRED`);
    vi.useRealTimers();
    expect((await signIn(user)).status).toBe(401);
  });

  test("an altered link does not confirm the address", async () => {
    const user = newUser();
    const link = new URL(await signUpAndGetLink(user));
    const [header, , signature] = link.searchParams.get("token")!.split(".");
    const payload = Buffer.from(
      JSON.stringify({ email: user.email, exp: 9999999999 }),
    ).toString("base64url");
    link.searchParams.set("token", [header, payload, signature].join("."));

    expect(await open(link.href)).toBe(`${VERIFIED_PAGE}&error=INVALID_TOKEN`);
    expect((await signIn(user)).status).toBe(401);
  });

  test("the sender cannot choose the mail's wording or destination", async () => {
    const user = { ...newUser(), name: "http://evil.example" };

    await signUp({ ...user, callbackURL: "/account" });

    const [mail] = await receiveMails(user.email, 1);
    expect(mail).not.toContain("evil.example");
    expect(new URL(linkIn(mail)).searchParams.get("callbackURL")).toBe(
      VERIFIED_PAGE,
    );
  });

  test("the open resend endpoint is closed", async () => {
    const response = await postAuth("/send-verification-email", {
      email: newUser().email,
    });

    expect(response.status).toBe(404);
  });
});

describe("registering an address that is already taken", () => {
  test("answers like a new one and only tells the owner", async () => {
    const owner = newUser();
    await open(await signUpAndGetLink(owner));
    const input = { password: randomUUID(), name: " Someone " };
    const fresh = newUser().email;

    const taken = await signUp({ ...input, email: owner.email });
    const free = await signUp({ ...input, email: fresh });

    expect(taken.status).toBe(200);
    expect(free.status).toBe(200);
    const varying = {
      id: expect.any(String),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    };
    const freeBody = await free.json();
    const takenBody = await taken.json();
    expect(Object.keys(takenBody.user)).toEqual(Object.keys(freeBody.user));
    expect(takenBody).toEqual({
      ...freeBody,
      user: { ...freeBody.user, ...varying, email: owner.email },
    });
    expect(takenBody.user.id).toHaveLength(freeBody.user.id.length);
    const [notice] = await receiveMails(owner.email, 2);
    expect(notice).toContain("すでに登録されています");
    expect(notice).not.toContain("token=");
    expect((await signIn(owner)).status).toBe(200);
  });

  test.each([{ name: " " }, { name: "a\u0000" }, { image: "https://example.com/a.png" }])(
    "refuses %j like for a new one",
    async (override) => {
      const owner = newUser();
      await signUp(owner);

      const taken = await signUp({ ...owner, ...override });
      const free = await signUp({ ...newUser(), ...override });

      expect(taken.status).toBe(400);
      expect(free.status).toBe(400);
      expect(await taken.json()).toEqual(await free.json());
    },
  );
});
