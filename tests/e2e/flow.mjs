// Records, edits and shares a video in real Chrome with fake devices.
// Usage: npm run build && npm start, then: npm run test:e2e
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const RECORD_SECONDS = Number(process.env.RECORD_SECONDS ?? 6);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : "chrome",
  args: [
    "--no-sandbox",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.grantPermissions(["camera", "microphone"], { origin: BASE });
const page = await context.newPage();
const problems = [];
page.on("pageerror", (error) => problems.push(error.message));
page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

// Chrome has no fake screen picker when headless, so a drawn canvas plays the screen.
await context.addInitScript(() => {
  navigator.mediaDevices.getDisplayMedia = async () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1600, height: 1000 });
    const draw = canvas.getContext("2d");
    const start = performance.now();
    setInterval(() => {
      draw.fillStyle = "#fbfbf8";
      draw.fillRect(0, 0, 1600, 1000);
      draw.fillStyle = "#20302a";
      draw.fillRect(0, 0, 300, 1000);
      for (let row = 0; row < 6; row++) {
        draw.fillStyle = row === 2 ? "#e2603f" : "#dfe5dc";
        draw.fillRect(360, 180 + row * 120, 900 - row * 70, 80);
      }
      draw.fillStyle = "#20302a";
      draw.font = "700 64px sans-serif";
      draw.fillText(`Q4 launch plan ${((performance.now() - start) / 1000).toFixed(1)}`, 360, 120);
    }, 33);
    return canvas.captureStream(30);
  };
});

const shot = async (name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const step = (name) => console.log(`ok  ${name}`);

await page.goto(BASE);
await page.waitForTimeout(900);
await shot("1-home");
await page.getByRole("button", { name: "Pause the demo" }).waitFor();
await page
  .locator('[data-demo="cobalt"][aria-checked="true"]')
  .waitFor({ state: "attached", timeout: 15_000 });
step("plays the Studio demo by itself");
await page.getByRole("button", { name: "Pause the demo" }).click();
await page.getByRole("button", { name: "Play the demo" }).waitFor();
await page.waitForTimeout(700);
const bubble = page.getByLabel("Try Studio").locator("svg[viewBox='0 0 320 180']");
await bubble.scrollIntoViewIfNeeded();
const before = await bubble.boundingBox();
await page.mouse.move(before.x + 40, before.y + 40);
await page.mouse.down();
await page.mouse.move(before.x + 340, before.y - 60, { steps: 6 });
await page.mouse.up();
assert.ok((await bubble.boundingBox()).x > before.x + 200);
step("lets visitors drag the camera in the homepage demo");
const reel = page.getByRole("navigation", { name: "Features" });
const pick = async (name) => {
  await reel.getByRole("button", { name }).click();
  await reel.locator('[aria-current="step"]', { hasText: name }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(900);
};
await pick("Instant link");
await pick("Crash rescue");
await page.getByRole("button", { name: "Close the tab" }).click();
await page.getByRole("button", { name: "Open Dailies again" }).click();
await page.getByRole("button", { name: "Get it back" }).click();
await page.getByText("Uploaded to the same link").waitFor();
await pick("Notch or bar");
await page.getByRole("radio", { name: "Show the bar" }).click();
step("runs the landing page demos");
await page.getByRole("link", { name: "See how it works" }).click();
await page.getByRole("tab", { name: "Send", selected: true }).waitFor({ timeout: 12_000 });
await page.getByRole("tab", { name: "Watch" }).click();
await page.getByText("Get an answer.").waitFor();
await page
  .getByRole("navigation", { name: "Page" })
  .getByRole("link", { name: "Record" })
  .waitFor();
step("plays the walkthrough by itself and brings in the menu");
const tools = page.getByRole("toolbar", { name: "Studio tools" });
await tools.scrollIntoViewIfNeeded();
await tools.getByRole("button", { name: "Backdrop" }).click();
await tools.getByRole("radio", { name: "Butter" }).click();
await tools.getByRole("button", { name: "Backdrop", exact: true }).waitFor({ timeout: 3000 });
step("folds a tool open, takes a choice and folds back");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/1b-home-full.png`, fullPage: true });

await page.getByRole("link", { name: "Start recording" }).first().click();
await page.waitForURL(/record/);
await page.waitForTimeout(900);
await shot("2a-setup");
await page.getByRole("button", { name: "Start recording" }).click();
await page.getByText("3", { exact: true }).waitFor();
await shot("2-countdown");
await page.getByRole("button", { name: "Stop" }).waitFor({ timeout: 10_000 });
let expected = -Date.now();
await page.waitForTimeout((RECORD_SECONDS * 1000) / 2);
assert.match(await page.getByRole("timer").innerText(), /^0:0[2-4]$/);
await shot("3-recording-bar");
await page.getByRole("button", { name: "More" }).click();
await page.waitForTimeout(600);
await shot("3-recording-bar-open");
await page.getByRole("button", { name: "Switch to the notch" }).click();
await page.mouse.move(700, 600);
await page.waitForTimeout(400);
await shot("3-recording-notch");
await page.getByRole("timer").hover();
await page.waitForTimeout(400);
await shot("3-recording-notch-open");
step("shows the time in the bar and in the notch");
await page.getByRole("button", { name: "Pause" }).click();
expected += Date.now();
await page.waitForTimeout(1500);
await page.getByRole("button", { name: "Resume" }).click();
expected -= Date.now();
await page.waitForTimeout((RECORD_SECONDS * 1000) / 2);
await page.getByRole("button", { name: "Stop" }).click();
expected += Date.now();
await page.waitForURL(/\/v\/.+studio/, { timeout: 20_000 });
step("records, pauses, resumes and saves");

const id = new URL(page.url()).pathname.split("/").pop();
const read = async () => (await page.request.get(`${BASE}/api/recordings/${id}`)).json();
const saved = await read();
assert.ok(Math.abs(saved.durationMs - expected) < 500, `length was ${saved.durationMs}`);
assert.ok(!JSON.stringify(saved).includes("uploadId"), "upload ids must stay on the server");
step("leaves out paused time and private fields");

await page.waitForTimeout(1200);
await shot("4-studio");
await page.getByRole("radio", { name: "Cobalt" }).click();
await page.getByRole("radio", { name: "Rounded square" }).click();
const videos = page.locator("video");
const camera = await videos.nth(1).boundingBox();
await page.mouse.move(camera.x + camera.width / 2, camera.y + camera.height / 2);
await page.mouse.down();
await page.mouse.move(400, 420, { steps: 8 });
await page.mouse.up();
await page.getByText("Click here to zoom in").waitFor();
const lane = await page.locator(".cursor-copy").boundingBox();
await page.mouse.click(lane.x + lane.width * 0.5, lane.y + lane.height / 2);
await page.getByRole("heading", { name: "Zoom" }).waitFor();
const screen = await videos.nth(0).boundingBox();
await page.mouse.click(screen.x + screen.width * 0.75, screen.y + screen.height * 0.4);
await page.getByText("Your link is up to date").waitFor({ timeout: 5000 });
await page.waitForTimeout(800);
await shot("5-edited");
const { edit } = await read();
assert.equal(edit.backdrop, "cobalt");
assert.equal(edit.camera.shape, "rounded");
assert.ok(edit.camera.x < 0.45, `camera x was ${edit.camera.x}`);
assert.equal(edit.zooms.length, 1);
step("saves backdrop, camera and zoom edits to the live link");

const trim = await page.getByRole("slider", { name: "Trim start" }).boundingBox();
await page.mouse.move(trim.x + 6, trim.y + 20);
await page.mouse.down();
await page.mouse.move(trim.x + lane.width * 0.2, trim.y + 20, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(1200);
assert.ok((await read()).edit.trim.startMs > 500);
step("trims");

const viewer = await (
  await browser.newContext({ viewport: { width: 1440, height: 900 } })
).newPage();
viewer.on("pageerror", (error) => problems.push(error.message));
await viewer.goto(`${BASE}/v/${id}`);
assert.equal(await viewer.getByRole("button", { name: "Edit" }).count(), 0);
await viewer.waitForTimeout(800);
await viewer.getByRole("button", { name: "Play", exact: true }).click();
await viewer.waitForTimeout(2200);
const drift = await viewer.evaluate((offset) => {
  const [main, face] = document.querySelectorAll("video");
  return { at: main.currentTime, drift: main.currentTime - offset / 1000 - face.currentTime };
}, saved.cameraOffsetMs);
assert.ok(drift.at > 1.5, `stuck at ${drift.at}`);
assert.ok(Math.abs(drift.drift) < 0.12, `camera drifted ${drift.drift}s`);
step(
  `plays for viewers with the camera ${Math.round(Math.abs(drift.drift) * 1000)} ms from the screen`,
);

await viewer.getByRole("button", { name: "Pause" }).click();
await viewer.getByLabel("Your name").fill("Meera");
await viewer.getByLabel("Comment", { exact: true }).fill("Can we move this up a week?");
await viewer.getByRole("button", { name: /Comment at/ }).click();
await viewer.getByText("Can we move this up a week?").first().waitFor();
if (SHOTS) await viewer.screenshot({ path: `${SHOTS}/6-watch.png` });
const refused = await viewer.request.patch(`${BASE}/api/recordings/${id}`, {
  data: { title: "x" },
});
assert.equal(refused.status(), 403);
step("takes comments, and refuses edits from anyone but the owner");

// Kill the tab mid-recording, then come back.
await page.goto(`${BASE}/record`);
await page.getByRole("button", { name: "Start recording" }).click();
await page.getByRole("button", { name: "Stop" }).waitFor({ timeout: 10_000 });
await page.waitForTimeout(4000);
await page.close({ runBeforeUnload: false });
const again = await context.newPage();
await again.goto(BASE);
await again.getByRole("button", { name: "Get it back" }).waitFor({ timeout: 5000 });
if (SHOTS) await again.screenshot({ path: `${SHOTS}/7-rescue.png` });
await again.getByRole("button", { name: "Get it back" }).click();
await again.waitForURL(/\/v\/.+studio/, { timeout: 15_000 });
await again.waitForTimeout(800);
assert.ok(await again.evaluate(() => document.querySelector("video").readyState >= 2));
step("rescues a recording after the tab is closed");

await again.goto(`${BASE}/library`);
await again.waitForTimeout(1200);
if (SHOTS) await again.screenshot({ path: `${SHOTS}/8-library.png` });
await again
  .getByRole("button", { name: /^Delete/ })
  .first()
  .click();
await again.getByRole("alertdialog").waitFor();
await again.getByRole("button", { name: "Delete", exact: true }).click();
await again.getByRole("alertdialog").waitFor({ state: "detached" });
assert.equal(await again.getByRole("listitem").count(), 1);
step("lists and deletes recordings");

await browser.close();
assert.deepEqual(problems, [], "the browser console should be clean");
step("no console errors");
