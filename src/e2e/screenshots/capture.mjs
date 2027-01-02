// Takes the landing page's pictures, and the one shown when a link is shared, from local test mode.
//   npm ci && npx playwright install chromium && npm run screenshots
// It starts the frontend and stops it again. The people and calls are made up, and no invite code is shown.
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), "../../frontend");
const outDir = join(frontend, "public/screens");
const PORT = 4271;
const SITE = `http://localhost:${PORT}`;
const PHONE = { width: 430, height: 860 };
/** The features sit side by side, so theirs are shorter. */
const FEATURE = { width: 430, height: 560 };
const PREVIEW = { width: 1200, height: 630 };
const MINUTE = 60_000;

/** Fails when the port is taken, so the pictures never come from a site that was already running. */
async function checkFree() {
  await new Promise((done, fail) => {
    const probe = createServer();
    probe.once("error", () => fail(new Error(`Port ${PORT} is in use. Stop what is using it first.`)));
    probe.listen(PORT, () => probe.close(done));
  });
}

/** Starts the frontend in test mode and gives a function that stops it. */
async function startSite() {
  const ng = join(frontend, "node_modules/@angular/cli/bin/ng.js");
  if (!existsSync(ng)) throw new Error(`Run npm ci in ${frontend} first`);
  await checkFree();
  const child = spawn(process.execPath, [ng, "serve", "--configuration", "test-mode", "--port", String(PORT)], {
    cwd: frontend,
    stdio: ["ignore", "ignore", "inherit"],
  });
  const stop = () => child.kill();
  process.once("exit", stop);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => process.exit(130));

  for (let second = 0; second < 120; second++) {
    if (child.exitCode !== null) throw new Error(`The frontend stopped with exit code ${child.exitCode}`);
    if (await fetch(SITE).then((reply) => reply.ok, () => false)) return stop;
    await new Promise((done) => setTimeout(done, 1000));
  }
  stop();
  throw new Error("The frontend did not start in 120 seconds");
}

const shots = new Map();
async function take(page, name) {
  await page.waitForTimeout(400); // the dial's needle turns
  const shot = await page.screenshot();
  shots.set(name, shot);
  return shot;
}

/** Scrolls so that an element starts just below the top. */
const toTop = (locator) => locator.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 8));

const stop = await startSite();
let browser;
try {
  browser = await chromium.launch();

  /** A phone on which this persona of the test mode is signed in. */
  async function phoneOf(persona, viewport) {
    const context = await browser.newContext({
      ...devices["Pixel 7"],
      viewport,
      deviceScaleFactor: 2,
      locale: "en-NZ",
      serviceWorkers: "block",
      baseURL: SITE,
    });
    await context.route((url) => url.hostname !== "localhost", (route) => route.abort()); // only this machine is reached
    await context.addInitScript((value) => sessionStorage.setItem("alwaysnear.testMode.persona", value), persona);
    return context.newPage();
  }

  const patient = await phoneOf("patient", PHONE);
  await patient.goto("/patient");
  await patient.getByRole("button", { name: "Water" }).waitFor();
  const hero = await take(patient, "patient");

  await patient.setViewportSize(FEATURE);
  const water = patient.getByRole("button", { name: "Water" });
  await toTop(patient.locator(".dial"));
  await water.dispatchEvent("pointerdown", { pointerId: 1 });
  await patient.locator(".dial-label", { hasText: "urgent" }).waitFor();
  await take(patient, "urgent");
  await water.dispatchEvent("pointercancel", { pointerId: 1 });

  await patient.getByRole("button", { name: "Tea / Coffee" }).click();
  await patient.getByText("Sent to 2 / 2").waitFor();
  await toTop(patient.getByRole("button", { name: "Tea / Coffee" }));
  await take(patient, "sent");

  await patient.goto("/carers");
  await patient.getByText("Robin Example").waitFor();
  await take(patient, "carers");

  const carer = await phoneOf("carer", FEATURE);
  await carer.goto("/carer");
  await carer.getByText("Notifications are on").waitFor();
  await carer.evaluate((minute) => {
    const calls = [
      { kind: "snack", severity: "mild", at: Date.now() - 48 * minute },
      { kind: "medication", severity: "urgent", at: Date.now() - 21 * minute },
      { kind: "tea-coffee", severity: "moderate", at: Date.now() },
    ];
    for (const detail of calls) window.dispatchEvent(new CustomEvent("alwaysnear.testMode.call", { detail }));
  }, MINUTE);
  await carer.locator(".recent li").nth(2).waitFor();
  await take(carer, "carer");

  const picture = await browser.newPage({ viewport: PREVIEW });
  await picture.setContent(`
    <style>
      body { margin: 0; height: 630px; display: flex; gap: 80px; padding: 0 90px; box-sizing: border-box; overflow: hidden;
        background: #0b3d91; color: #fff; font-family: system-ui, sans-serif; }
      div { flex: 1; align-self: center; }
      svg { width: 110px; border: 2px solid #fff; border-radius: 24px; }
      h1 { margin: 16px 0; font-size: 84px; }
      p { margin: 0; font-size: 40px; line-height: 1.35; }
      img { box-sizing: border-box; width: 380px; height: 760px; margin-top: 60px; border: 3px solid #fff; border-radius: 28px; }
    </style>
    <div>${readFileSync(join(frontend, "public/icons/icon.svg"), "utf8")}<h1>AlwaysNear</h1><p>A call button for home.</p></div>
    <img alt="" src="data:image/png;base64,${hero.toString("base64")}">`);
  await take(picture, "preview");
} finally {
  await browser?.close();
  stop();
}

// Written last: the running site reloads when a file in public/ changes.
mkdirSync(outDir, { recursive: true });
for (const [name, shot] of shots) {
  const { width, height, size } = await sharp(shot).png({ palette: true, quality: 90, effort: 10 }).toFile(join(outDir, `${name}.png`));
  console.log(`${name}.png ${width}x${height}, ${Math.round(size / 1024)} kB`);
}
