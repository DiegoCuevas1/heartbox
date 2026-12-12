import { test, expect } from "@playwright/test";

test("welcome and account access work on desktop and phone", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Family memories/ }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0),
  );
  await page.screenshot({ path: info.outputPath("home.png") });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: info.outputPath("phone.png") });
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByLabel("First name").fill("River");
  await page.getByLabel("Last name").fill("Cloud");
  await page.getByLabel("Email").fill("river@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Campfire-88-tea");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Start your first HeartBox" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("first.png") });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("switch", { name: "Dark mode" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/timeline");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await page.getByLabel("Email").fill("river@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Campfire-88-tea");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 1366, height: 850 });
  await expect(
    page.getByRole("heading", { name: "Start your first HeartBox" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("timeline.png") });
});
