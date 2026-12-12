import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const target = new URL(process.argv[2] || new URL("../docs/index.html", import.meta.url));
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-gpu", "--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    offline: target.protocol === "file:",
  });
  page.setDefaultTimeout(12000);
  const errors = [],
    extras = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 500));
  });
  page.on("request", (r) => {
    if (r.resourceType() !== "document" && !r.url().startsWith("data:")) extras.push(r.resourceType());
  });
  const response = await page.goto(target.href);
  if (target.protocol !== "file:") assert.equal(response.status(), 200);
  await page.waitForSelector("#boot", { state: "hidden" });
  assert.equal(await page.getAttribute("body", "data-state"), "ready");
  if (process.env.GAME_SCREENSHOT) await page.screenshot({ path: process.env.GAME_SCREENSHOT });
  await page.locator("#start").click();
  await page.keyboard.down("ArrowUp");
  await page.waitForFunction(() => Number(document.getElementById("count").textContent) === 1);
  assert.equal(await page.textContent("#score"), "100");
  const speed = Number(await page.textContent("#velocity"));
  assert.ok(speed > 0);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.press("p");
  assert.equal(await page.getAttribute("body", "data-state"), "paused");
  const paused = await page.textContent("#timer");
  await page.waitForTimeout(220);
  assert.equal(await page.textContent("#timer"), paused);
  await page.locator("#continue").click();
  await page.locator("#restart").click();
  await page.waitForFunction(() => document.getElementById("score").textContent === "0");
  assert.equal(await page.getAttribute("body", "data-state"), "running");
  assert.deepEqual(errors, []);
  assert.deepEqual(extras, []);
  console.log(
    "Passed: start, first gate (+100), pause, resume, restart, no external assets. Speed:",
    speed,
    "km/h",
  );
} finally {
  await browser.close();
}
