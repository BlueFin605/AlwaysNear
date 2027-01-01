import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MARKER, checkProductionBuild } from "./production-build.mjs";

const source = `const KEY = "${MARKER}.signedOut";`;
const clean = { name: "main.js", content: "console.log(1)" };

test("passes a build without test mode", () => {
  assert.match(checkProductionBuild(source, [clean]), /Checked 1 scripts/);
});

test("fails when a script holds test mode code, and names it", () => {
  const leaked = { name: "chunk-1.js", content: `sessionStorage.getItem("${MARKER}.persona")` };
  assert.throws(() => checkProductionBuild(source, [clean, leaked]), /in the production build: chunk-1\.js$/);
});

test("fails when there are no scripts to check", () => {
  assert.throws(() => checkProductionBuild(source, []), /No scripts found/);
});

test("fails when the marker was renamed in the stand-in", () => {
  assert.throws(() => checkProductionBuild('const KEY = "other.signedOut";', [clean]), /no longer contains/);
});

test("matches the real stand-in source", () => {
  const real = readFileSync(new URL("../src/app/test-mode/test-mode.stand-in.ts", import.meta.url), "utf8");
  assert.doesNotThrow(() => checkProductionBuild(real, [clean]));
});
