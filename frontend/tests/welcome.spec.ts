import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// e2e_server.py bootstraps this HeartBox and writes its invite code for signups.
function inviteCode(): string {
  return JSON.parse(
    readFileSync(resolve(__dirname, "..", "..", ".e2e-invite.json"), "utf8"),
  ).inviteCode;
}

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
  await page.getByLabel("HeartBox invite code").fill(inviteCode());
  await page.getByRole("button", { name: "Create account" }).click();
  // Invite-only signup lands the new member inside the HeartBox they joined.
  await expect(
    page.getByRole("heading", { name: "Beta Family" }),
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
  // River is a member of Beta Family now, so the timeline shows the
  // "add a relic" empty state rather than the no-HeartBox onboarding state.
  await expect(
    page.getByRole("heading", { name: "Add your first relic" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("timeline.png") });
});
