import { expect, test } from "vitest";
import {
  passwordChangeSchema,
  profileSchema,
  signInSchema,
  signUpSchema,
} from "./credentials";

const valid = {
  name: "山田",
  email: "user@example.com",
  password: "long-enough-password",
};

test("accepts valid sign-up input and trims the name and email", () => {
  const input = { ...valid, name: " 山田 ", email: " user@example.com " };

  expect(signUpSchema.parse(input)).toEqual(valid);
});

test.each([
  ["name", " "],
  ["name", "あ".repeat(101)],
  ["email", "not-an-email"],
  ["email", `${"a".repeat(243)}@example.com`],
  ["password", "x".repeat(11)],
  ["password", "x".repeat(129)],
])("rejects sign-up when %s is %j", (field, value) => {
  const result = signUpSchema.safeParse({ ...valid, [field]: value });

  expect(result.error?.issues.map(({ path }) => path[0])).toEqual([field]);
});

test("a new password follows the sign-up rules, the current one does not", () => {
  const parse = (currentPassword: string, newPassword: string) =>
    passwordChangeSchema.safeParse({ currentPassword, newPassword }).success;

  expect(parse("old", valid.password)).toBe(true);
  expect(parse("old", "x".repeat(11))).toBe(false);
  expect(parse("", valid.password)).toBe(false);
});

test("keeps surrounding spaces in passwords", () => {
  const password = ` ${valid.password} `;

  expect(signUpSchema.parse({ ...valid, password }).password).toBe(password);
});

test("sign-in only requires a password to be present", () => {
  const { email } = valid;

  expect(signInSchema.safeParse({ email, password: "x" }).success).toBe(true);
  expect(signInSchema.safeParse({ email, password: "" }).success).toBe(false);
});

test("profiles cannot carry an image", () => {
  const image = "https://example.com/a.png";

  expect(profileSchema.safeParse({ name: "a", image }).success).toBe(false);
  expect(profileSchema.safeParse({ name: "a", image: null }).success).toBe(true);
});
