// Decides whether the local test mode's stand-in code reached the production output.
export const MARKER = "alwaysnear.testMode";

/**
 * @param {string} standInSource text of test-mode.stand-in.ts
 * @param {{ name: string, content: string }[]} scripts the built .js files
 * @returns {string} what was checked; throws when the build must not ship
 */
export function checkProductionBuild(standInSource, scripts) {
  // If the marker is ever renamed in the source, this check would pass blindly.
  if (!standInSource.includes(`"${MARKER}.`)) {
    throw new Error(`test-mode.stand-in.ts no longer contains "${MARKER}"; update this check.`);
  }
  if (scripts.length === 0) {
    throw new Error("No scripts found in the build output.");
  }
  const found = scripts.filter((script) => script.content.includes(MARKER));
  if (found.length > 0) {
    throw new Error(`Local test mode is in the production build: ${found.map((script) => script.name).join(", ")}`);
  }
  return `Checked ${scripts.length} scripts: no local test mode in the production build.`;
}
