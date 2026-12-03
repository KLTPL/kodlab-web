// @ts-check
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://kodlab.pl",
  output: "static",
  // The first thing a visitor sees is this HTML without styles, so its whitespace is content:
  // compressing it would run the nav links and other inline elements together.
  compressHTML: false,
});
