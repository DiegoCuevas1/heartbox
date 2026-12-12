import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// e2e_server.py bootstraps this HeartBox and writes its invite code for signups.
// Read lazily: the file only exists once the seed server has started.
function inviteCode(): string {
  const file = resolve(__dirname, "..", "..", ".e2e-invite.json");
  return JSON.parse(readFileSync(file, "utf8")).inviteCode;
}

async function signup(page: Page, name: string) {
  await page.goto("/auth/sign-up");
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Last name").fill("Reyes");
  await page.getByLabel("Email").fill(name + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Toast-244!parrot");
  await page.getByLabel("HeartBox invite code").fill(inviteCode());
  await page.getByRole("button", { name: "Create account" }).click();
  // Invite-only signup puts the new member straight into the HeartBox they joined.
  await expect(
    page.getByRole("heading", { name: "Beta Family" }),
  ).toBeVisible();
}

test("slow connections keep the profile visible and the dialog dismissible", async ({
  page,
}) => {
  await signup(page, "Nora");
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  const profile = page.getByRole("heading", {
    name: "Nora Reyes",
    includeHidden: true,
  });
  await expect(profile).toBeVisible();
  let finish!: () => void;
  const delayed = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(
    "**/api/user/connections",
    async (route) => {
      await delayed;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await page.getByRole("button", { name: "0 connections" }).click();
    const dialog = page.getByRole("dialog", { name: "My connections" });
    await expect(dialog.getByRole("status")).toBeVisible();
    await expect(profile).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  } finally {
    finish();
  }
  await page.getByRole("button", { name: "0 connections" }).click();
  await expect(
    page.getByText(/send your first connection request/),
  ).toBeVisible();
});

test("failed background reads clear cached results and retry recovers", async ({
  page,
}) => {
  await signup(page, "Kit");
  const settings = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Settings", exact: true });
  await settings.click();
  const likes = page.getByLabel("Hearts on your relics");
  await likes.uncheck();
  await expect(likes).toBeEnabled();
  await page.getByRole("link", { name: "Timeline", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await page.route(
    "**/api/user/settings",
    (route) => route.fulfill({ status: 403 }),
    { times: 1 },
  );
  await settings.click();
  await expect(page.getByText("Couldn’t load your settings.")).toBeVisible();
  await expect(likes).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(likes).toBeVisible();
  await expect(likes).not.toBeChecked();
});

test("profile, preferences, search, connections and direct invitation", async ({
  page,
  browser,
  baseURL,
}, info) => {
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
    baseURL,
  });
  await signup(guest, "Dan");
  await guest.getByRole("link", { name: "Profile", exact: true }).click();
  await guest.getByRole("button", { name: "Edit profile" }).click();
  await guest.getByLabel("First name").fill("Daniel");
  await guest
    .getByLabel("Profile photo")
    .setInputFiles("public/images/icon-blue.png");
  await guest.getByRole("button", { name: "Save changes" }).click();
  await expect(
    guest.getByRole("heading", { name: "Daniel Reyes" }),
  ).toBeVisible();
  await guest.goto("/settings");
  await guest.getByLabel(/Who can find/).selectOption("everyone");
  const likes = guest.getByLabel("Hearts on your relics");
  await likes.uncheck();
  await expect(likes).toBeEnabled();
  await guest.reload();
  await expect(guest.getByLabel(/Who can find/)).toHaveValue("everyone");
  await expect(likes).toBeVisible();
  await expect(likes).not.toBeChecked();
  await signup(page, "Paula");
  await page.getByLabel("Search HeartBox").fill("Daniel");
  await page.getByLabel("Search HeartBox").press("Enter");
  await page.getByRole("link", { name: "Daniel Reyes" }).click();
  await page.getByRole("button", { name: "Add connection" }).click();
  await expect(
    page.getByRole("button", { name: "Cancel request" }),
  ).toBeVisible();
  await guest.goto("/notifications");
  await guest.getByRole("button", { name: "Accept" }).click();
  await expect(guest.getByText(/is now connected/)).toBeVisible();
  await guest.getByRole("link", { name: "Profile", exact: true }).click();
  await guest
    .getByRole("button", { name: "1 connection", exact: true })
    .click();
  await guest.getByLabel("Relationship to Paula Reyes").selectOption("Cousin");
  await expect(guest.getByLabel("Relationship to Paula Reyes")).toHaveValue(
    "Cousin",
  );
  await guest.getByRole("button", { name: "Close", exact: true }).click();
  await page.goto("/families/add-family");
  await page.getByLabel("HeartBox name").fill("Cousins");
  await page.getByRole("button", { name: "Create HeartBox" }).click();
  await page.getByRole("button", { name: "Invite connections" }).click();
  await expect(page.getByRole("dialog").getByText("Cousin")).toHaveCount(0);
  await page.getByLabel("Daniel Reyes").check();
  await page.getByRole("button", { name: "Send invitations" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await guest.goto("/notifications");
  await guest.getByRole("button", { name: "Join HeartBox" }).click();
  await expect(guest.getByRole("heading", { name: "Cousins" })).toBeVisible();
  await expect(guest.getByRole("link", { name: "2 members" })).toBeVisible();
  await guest.screenshot({ path: info.outputPath("invited.png") });
  await guest.close();
});

test("family photo, invitation, gallery, interaction and revocation", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(160_000);
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
    baseURL,
  });
  await signup(page, "Ana");
  const main = page.getByRole("main");
  await page.goto("/families/add-family");
  await page.getByLabel("HeartBox name").fill("Family album");
  await page.getByRole("button", { name: "Create HeartBox" }).click();
  await expect(
    main.getByRole("heading", { name: "Family album" }),
  ).toBeVisible();
  const family = page.url();
  const code = await main.locator(".select-all").innerText();
  await main.getByRole("link", { name: "Add a relic" }).click();
  await page.getByLabel("Title").fill("Summer beach trip");
  await page.getByLabel(/Description/).fill("Our first time on the coast.");
  await page.getByLabel(/Occasion/).selectOption("New Year");
  await page
    .locator("input[type=file]")
    .setInputFiles("public/images/home_family.jpg");
  await expect(page.getByAltText("Photo preview")).toBeVisible();
  await page.getByRole("button", { name: "Add a relic" }).click();
  await main
    .getByRole("heading", { name: "Summer beach trip" })
    .getByRole("link")
    .click();
  await main.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Beach trip");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Beach trip" })).toBeVisible();
  const detail = page.url();
  const media = await page
    .locator("img[src^='/api/media/']")
    .first()
    .getAttribute("src");
  expect(media).toBeTruthy();
  await signup(guest, "Sam");
  expect((await guest.request.get(media!)).status()).toBe(404);
  await guest.goto(detail);
  await expect(guest.getByText("This relic is unavailable")).toBeVisible();
  await guest.goto("/families/add-family?mode=join");
  await guest.getByLabel("Invite code").fill(code);
  await guest.getByRole("button", { name: "Join HeartBox" }).click();
  await expect(
    guest.getByRole("heading", { name: "Family album" }),
  ).toBeVisible();
  await guest.getByRole("link", { name: "My box" }).click();
  await guest.getByRole("button", { name: "Received" }).click();
  await guest
    .getByLabel("Filter collection by occasion")
    .selectOption("New Year");
  await guest.getByRole("link", { name: /Beach trip/ }).click();
  await expect(
    guest.getByRole("heading", { name: "Beach trip" }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      guest
        .locator("img[src^='/api/media/']")
        .first()
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
    )
    .toBeGreaterThan(0);
  await guest.getByRole("button", { name: /Like relic/ }).click();
  await expect(
    guest.getByRole("button", { name: /Unlike relic/ }),
  ).toBeVisible();
  await guest.getByLabel("Write a comment").fill("Good memories!");
  await guest.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(guest.getByText("Good memories!")).toBeVisible();
  await guest.screenshot({
    path: info.outputPath("guest.png"),
    fullPage: true,
  });
  // Keep this document alive so a reload cannot conceal a stale cache entry.
  await guest.getByRole("link", { name: "My box" }).click();
  await expect(guest).toHaveURL(/\/collection$/);
  await page.goto("/notifications");
  await expect(page.getByText(/left a comment/)).toBeVisible();
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(
    page.getByRole("button", { name: "Mark all as read" }),
  ).toBeHidden();
  await page.goto(detail);
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByLabel("Reply to Sam").fill("Let’s go again!");
  await page.getByRole("button", { name: "Post reply" }).click();
  await expect(page.getByText("Let’s go again!")).toBeVisible();
  await page.goto("/categories/new-year-relics");
  await expect(main.getByRole("heading", { name: "Beach trip" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("category.png") });
  await page.goto(family + "/settings");
  await main.getByRole("button", { name: /Remove/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove member" })
    .click();
  await expect(main.getByText(code)).toBeHidden();
  expect((await guest.request.get(media!)).status()).toBe(404);
  await guest.goBack();
  await expect(guest).toHaveURL(detail);
  await expect(guest.getByText("This relic is unavailable")).toBeVisible();
  await expect(guest.getByText("Good memories!")).toHaveCount(0);
  await guest.reload();
  await expect(guest.getByText("This relic is unavailable")).toBeVisible();
  await guest.close();
  await page.goto(detail);
  await page.getByRole("button", { name: "Delete relic", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete relic" })
    .click();
  await expect(page.getByText("Share the first memory")).toBeVisible();
  expect((await page.request.get(media!)).status()).toBe(404);
});

test("invite-only signup refuses an invalid code", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await page.getByLabel("First name").fill("Nope");
  await page.getByLabel("Last name").fill("Reyes");
  await page.getByLabel("Email").fill("nope@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Toast-244!parrot");
  await page.getByLabel("HeartBox invite code").fill("ZZZZZZZZ");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Invalid invite code" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/sign-up/);
});

test("a valid invite code joins the new account to that HeartBox", async ({
  page,
}) => {
  await signup(page, "Ines");
  await expect(
    page.getByRole("heading", { name: "Family wall" }),
  ).toBeVisible();
});
