// The Content-Security-Policy in public/_headers lets a script written into the page run only if it names the script's
// hash. This works the hashes out from the built pages and puts them in place of the policy's placeholder, so a change
// to such a script (src/layouts/Base.astro) never leaves a stale hash behind, which would silently stop it on the live
// site alone: `pnpm dev` and `pnpm preview` send no headers.

import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const PLACEHOLDER = "'inline-script-hashes'";
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
/** Files of their own come under 'self', and JSON-LD is data: neither needs a hash. */
const NEEDS_NONE = /\ssrc=|application\/ld\+json/;

/** @returns {import("astro").AstroIntegration} */
export default function cspHash() {
  return {
    name: "kodlab:csp-hash",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const headers = new URL("_headers", dir);
        const policy = await readFile(headers, "utf8");
        if (policy.split(PLACEHOLDER).length !== 2) throw new Error(`public/_headers must hold ${PLACEHOLDER} once.`);

        const pages = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".html"));
        const hashes = new Set();
        for (const page of pages) {
          for (const [, attributes, code] of (await readFile(new URL(page, dir), "utf8")).matchAll(SCRIPT)) {
            if (NEEDS_NONE.test(attributes)) continue;
            hashes.add(`'sha256-${createHash("sha256").update(code).digest("base64")}'`);
          }
        }
        await writeFile(headers, policy.replace(PLACEHOLDER, [...hashes].sort().join(" ")));
      },
    },
  };
}
