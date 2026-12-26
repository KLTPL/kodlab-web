// @ts-check
import { defineConfig } from "astro/config";
import cspHash from "./src/integrations/csp-hash.mjs";

export default defineConfig({
  site: "https://kodlab.pl",
  output: "static",
  // The first thing a visitor sees is this HTML without styles, so its whitespace is content:
  // compressing it would run the nav links and other inline elements together.
  compressHTML: false,
  // Files as named in src/pages: en/404.astro must become en/404.html, the name Cloudflare Pages looks for.
  build: { format: "preserve" },
  integrations: [cspHash()],
  // Polish at /, English at /en/: components read the page's language from Astro.currentLocale (src/i18n/).
  i18n: {
    locales: ["pl", "en"],
    defaultLocale: "pl",
    routing: { prefixDefaultLocale: false },
  },
});
