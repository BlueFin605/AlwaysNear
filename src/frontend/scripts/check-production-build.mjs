// Runs after `npm run build`. Fails if the local test mode's stand-in code
// reached the production output.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const MARKER = "alwaysnear.testMode";
const root = fileURLToPath(new URL("..", import.meta.url));
const output = join(root, "dist", "browser");

// If the marker is ever renamed in the source, this check would pass blindly.
if (!readFileSync(join(root, "src/app/test-mode/test-mode.stand-in.ts"), "utf8").includes(`"${MARKER}.`)) {
  console.error(`test-mode.stand-in.ts no longer contains "${MARKER}"; update this check.`);
  process.exit(1);
}

const scripts = readdirSync(output, { recursive: true }).filter((file) => file.endsWith(".js"));
if (scripts.length === 0) {
  console.error(`No scripts found in ${output}.`);
  process.exit(1);
}

const found = scripts.filter((file) => readFileSync(join(output, file), "utf8").includes(MARKER));
if (found.length > 0) {
  console.error(`Local test mode is in the production build: ${found.join(", ")}`);
  process.exit(1);
}
console.log(`Checked ${scripts.length} scripts: no local test mode in the production build.`);
