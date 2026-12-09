// Rewrites the VERSION constant in public/sw.js from the active version
// string in src/utils/version.js. Runs as part of `npm run build`.
//
// Why: the browser detects a service worker update by re-fetching sw.js
// and comparing bytes, so shipping an update to installed apps REQUIRES
// sw.js to change. Syncing VERSION from the single source of truth
// (version.js) means a normal version bump also updates the service
// worker — no second place to remember.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const versionJsPath = join(root, "src", "utils", "version.js");
const swPath = join(root, "public", "sw.js");

// The active version is the first quoted string in version.js (the export
// line; older versions stay below as comments).
const versionJs = readFileSync(versionJsPath, "utf8");
const match = versionJs.match(/"([^"]+)"/);
if (!match) {
    throw new Error(
        "could not read the active version from src/utils/version.js",
    );
}

const sw = readFileSync(swPath, "utf8");
const updated = sw.replace(
    /const VERSION = "[^"]*";/,
    `const VERSION = ${JSON.stringify(match[1])};`,
);
if (updated === sw) {
    throw new Error(
        "VERSION line not found in public/sw.js — update sync-sw-version.mjs",
    );
}

writeFileSync(swPath, updated);
console.log(`public/sw.js VERSION -> ${match[1]}`);
