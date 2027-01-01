// Runs after `npm run build`. Fails if the local test mode's stand-in code
// reached the production output.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkProductionBuild } from "./production-build.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = join(root, "dist", "browser");

const scripts = readdirSync(output, { recursive: true })
  .filter((file) => file.endsWith(".js"))
  .map((name) => ({ name, content: readFileSync(join(output, name), "utf8") }));

try {
  console.log(checkProductionBuild(readFileSync(join(root, "src/app/test-mode/test-mode.stand-in.ts"), "utf8"), scripts));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
