// Run against the disposable Compose projects in the CI recovery drill.
import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const mode = process.argv[2];
assert(["seed", "check"].includes(mode), "Choose seed or check.");
const port = process.env.CHECK_PORT || "8443";
assert(/^\d{4,5}$/.test(port), "Expected a local HTTPS port.");
const baseURL = "https://localhost:" + port;
const password = process.env.HEARTBOX_CHECK_PASSWORD;
assert(
  password,
  "Set HEARTBOX_CHECK_PASSWORD for the disposable test accounts.",
);
const browser = await chromium.launch({
  channel: process.env.HEARTBOX_BROWSER,
});

async function account(firstName) {
  const context = await browser.newContext({
    baseURL,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  const get = async (route) => {
    const response = await context.request.get("/api/user/" + route);
    assert(response.ok(), route + " returned " + response.status());
    return response.json();
  };
  const post = async (route, data, multipart = false) => {
    const token = (await context.cookies()).find((c) => c.name === "csrftoken");
    const response = await context.request.post("/api/user/" + route, {
      headers: { Origin: baseURL, "X-CSRFToken": token.value },
      ...(multipart ? { multipart: data } : { data }),
    });
    assert(response.ok(), route + " returned " + response.status());
  };
  await get("check-login");
  const login = { email: firstName.toLowerCase() + "@example.test", password };
  if (mode === "seed") {
    await post("sign-up", { ...login, firstName, lastName: "Test" });
  }
  await post("sign-in", login);
  return { page, get, post };
}

// Record a short playable WebM without a binary video fixture or external service.
async function clip(page) {
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 96;
    const draw = canvas.getContext("2d");
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8",
    });
    const chunks = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let i = 0; i < 12; i++) {
      draw.fillStyle = `rgb(53, 100, ${150 + i * 5})`;
      draw.fillRect(0, 0, 128, 96);
      await new Promise((resolve) => setTimeout(resolve, 90));
    }
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  return Buffer.from(bytes);
}

try {
  // Caddy may still be issuing its local certificate after a restart.
  const probe = await browser.newContext({ baseURL, ignoreHTTPSErrors: true });
  await expect
    .poll(
      async () => {
        const response = await probe.request
          .get("/api/health", { timeout: 3000 })
          .catch(() => null);
        return response?.ok();
      },
      { timeout: 60000 },
    )
    .toBe(true);
  await probe.close();
  const owner = await account("Rose");
  const member = await account("Jay");
  const outsider = await account("Max");
  const message = "Remember this day?";
  if (mode === "seed") {
    await owner.post("families", { family_name: "Test album" });
    const [box] = await owner.get("families");
    await member.post("families/join-family", { inviteCode: box.invite_code });
    const photo = await readFile(
      new URL("../public/images/home_family.jpg", import.meta.url),
    );
    for (const [title, media_type, name, mimeType, buffer] of [
      ["Sunset", "IMAGE", "sunset.jpg", "image/jpeg", photo],
      ["Colors", "VIDEO", "colors.webm", "video/webm", await clip(owner.page)],
    ]) {
      await owner.post(
        "posts",
        {
          familyId: String(box.id),
          title,
          media_type,
          media: { name, mimeType, buffer },
        },
        true,
      );
    }
    const image = (await member.get("posts")).find((p) => p.title === "Sunset");
    await member.post("comments", { postId: image.id, message });
  }

  const [box] = await owner.get("families");
  assert.equal(box.member_count, 2);
  const posts = await member.get("posts?scope=received");
  assert.equal(posts.length, 2);
  assert.deepEqual(await outsider.get("posts"), []);
  for (const post of posts) {
    assert.match(post.media_url, /^\/api\/media\/local\/post_media\//);
    const denied = await outsider.page.request.get(post.media_url);
    assert.equal(denied.status(), 404);
    const page = member.page;
    await page.goto("/posts/" + post.id);
    if (post.title === "Sunset") {
      await expect(page.getByText(message, { exact: true })).toBeVisible();
      await page
        .getByRole("button", { name: "View full photo" })
        .getByAltText("Sunset")
        .evaluate((image) => image.decode());
    } else {
      assert.equal(post.title, "Colors");
      const range = await member.page.request.get(post.media_url, {
        headers: { Range: "bytes=0-3" },
      });
      assert.equal(range.status(), 206);
      assert.equal((await range.body()).toString("hex"), "1a45dfa3");
      const video = page.getByLabel("Colors", { exact: true });
      await video.evaluate((element) => {
        element.muted = true;
        return element.play();
      });
      await expect
        .poll(() => video.evaluate((element) => element.currentTime))
        .toBeGreaterThan(0.2);
    }
  }
  console.log(
    "Verified photo decoding, video playback, comment, membership and outsider denial.",
  );
} finally {
  await browser.close();
}
