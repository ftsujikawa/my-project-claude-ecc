import { expect, test } from "@playwright/test";

test("shows the home page", async ({ page }) => {
  const response = await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "My Project" }),
  ).toBeVisible();
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(headers["strict-transport-security"]).toBe("max-age=31536000");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("production pages do not mention the development mail tool", async ({
  page,
}) => {
  for (const path of ["/sign-up", "/sign-in", "/forgot-password"]) {
    await page.goto(path);
    await expect(page.getByRole("button")).toBeVisible();
    expect(await page.content(), path).not.toContain("受信ツール");
  }
});
