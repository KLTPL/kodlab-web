# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

KodLab's one-page portfolio (kodlab.pl in Polish, kodlab.pl/en/ in English). Visitors land on unstyled HTML with one button; clicking it
"builds" the designed site in front of them. Astro static site, pnpm, Node ≥ 22.23.4. Cloudflare Pages deploys
every push to `main` (`pnpm build` → `dist/`), so pushing `main` publishes.

## Commands

```sh
pnpm dev      # dev server, http://localhost:4321
pnpm build    # static build to dist/
pnpm preview  # serve dist/
pnpm check    # astro check: types and diagnostics; the only automated check (no test suite, no linter)
```

URL switches for inspecting the page: `?speed=0.2` slows every build animation (CSS ones too, via `--ts`);
`?fit=js` forces the JS fallback for CSS `text-fit`.

## Architecture

**The raw page is content.** `src/components/Page.astro` (rendered by `src/pages/index.astro` and
`src/pages/en/index.astro`) holds the intro plus `#strona` (`hidden="until-found"`),
which holds the slides (`main > section`) and the footer. Before the build the browser's default styles are the
design, so:
- every rule in `src/styles/` is gated on a class that only JavaScript adds (`.is-styled` on a part, or the
  root classes below). An ungated rule changes the landing page.
- `compressHTML` is off in `astro.config.mjs` because whitespace between inline elements is visible.

**Build state machine** (`src/scripts/build.js`, entry `src/scripts/main.js`):
- Root classes in order: `is-building` → `is-winding` → `is-typeset` → `has-base` → `is-laid-out` → `is-built`.
- Sequence: the browser's grey button turns into a pill and winds up (`effects.js`), the page prints as plain HTML top to bottom
  (`print.js`), then the design goes on in one brushstroke (`stroke.js`): every slide styled at once
  behind a bottom-up wipe (a view transition), and the view sweeps to the top on one accelerating,
  tapering curve, motion-blurred by speed; as the view eases into the top, the hero opens to full
  screen height in the same swipe. Last, its text clicks into place, a view transition on a soft
  spring (`build.css`).
- Esc aborts the shared `AbortController` (no on-screen controls or captions during the build); every wait goes through `until`/`wait` so it can
  be cut short. Reduced motion skips straight to the built state.
- Ends by dispatching `kodlab:built`; the nav's "Zbuduj od zera" and the footer's "Pokaż bez CSS" (both `.unbuild`,
  `unbuild()`) revert to raw and dispatch `kodlab:raw`.
- Built once per tab: a finished (or skipped) build is remembered in `sessionStorage` (`remember.js`), so a reload
  opens the page built (`restore()`, no build). An inline script in `Base.astro`'s `<head>` sets `is-restoring`,
  which hides `<body>` until then, so the raw page never flashes. `unbuild()` forgets it. `place.js` saves the slide
  on `pagehide` and jumps back to it before the page shows; the browser's own scroll restoration is off (Firefox
  replays it as a smooth scroll after the page shows, which the slides cut short).
- Durations are written at nominal speed and pass through `ms()`; `PACE` in `effects.js` sets the whole
  build's speed. Change the pace there, not per animation.

**After the build** (independent modules mounted in `main.js`, idle until the page is built):
- `lede-type.js`: the raw page has its own greeting; the hero's (a `<template>` in `Intro.astro`) swaps in as the
  hero clicks in (`build.js`). It is blank while the hero clicks in, then a caret types it out, stops a second
  on "internetowe.", adds two dots and types "i nie tylko." below. The text is never changed: the untyped rest is
  a transparent CSS highlight, so lines never reflow and screen readers get the whole paragraph.
- `slides.js`: on desktop (fine pointer, ≥ 64rem × 36rem, no reduced motion) one wheel/key gesture moves one
  slide on a spring and sets `has-slides`; elsewhere CSS scroll snap applies (`site.css`; on phones mandatory,
  one slide per swipe, from `site-phone.css`).
- `offer-art.js` + `offer-art-layout.js`: the Oferta slide's SVG line art, laid out in JS from measured column
  and heading boxes, drawn stroke by stroke by a pencil when the slide is mostly in view; resets when it leaves
  through the bottom edge.
- `lab.js` + `lab-timeline.js` + `lab-models/`: each Lab plate's line drawing acts its project out (a few
  seconds, once) when it is mostly in view; mouse move, focus or tap replays it. A drawing's markup is its last
  frame, so reduced motion just shows it. Windows take the height the screen leaves (up to 16:10) so both rows
  fit; drawings are 320 × 200 but only the band y 20–180 is sure to show, so keep what matters inside it. On phones
  the plates are a sideways track that `lab-swipe.js` moves one plate per swipe (the native fling skipped several) or per tap on its two arrows.
- `about-reel.js`: the O mnie heading's last word reads "wczoraj."; once the line is fully in view a red pen
  crosses it out and the line moves up to "lat.", crossed out in turn, then lands on "podstawówki.", which the pen
  underlines (the underline stays). The reel is an aria-hidden copy laid over the line, sized from widths and
  placed by baselines, because `text-fit` grows the type without changing its computed font size or letter spacing.
- `peek.js`: hover/focus preview card of client screenshots on the Realizacje list. `work-tap.js`: on phones and
  every touch screen (`hover: none`), a tap on a row, or its plus (a button), opens its screenshot under it instead. `reveal.js`: list rows come into focus on scroll. `fit.js`:
  fallback for `text-fit`.

**Styles**: `build.css` (build-time UI), `built-base.css`, `site.css` (tokens, hero, shared slide rules, footer),
`site-slides.css` (one composition per poster slide), `site-work.css` + `site-work-tap.css` (Realizacje, and its tap list), `site-offer-art.css`,
`site-lab.css` + `site-lab-models.css` (Lab plates and their drawings), `site-about-reel.css`, `site-lede-type.css`,
`site-phone.css`.

**Phones** (`width < 36rem`, all in `site-phone.css`): after 2020.works on a small screen, each slide makes one
gesture at full size and sets the rest small. The hero stands "KodLab" on its side, full screen height (rotated,
so `text-fit` still works along its length and the build's last view transition swings it round); the client
list is a catalogue with tap previews; Lab plates are a sideways swipe; the address fills Kontakt. Each slide is
exactly one screen (`100 * var(--vh)`, measured by `screen-height.js`: Firefox on Android gets `dvh` wrong here), the footer included, and snaps one per swipe: a slide taller than the screen breaks the snapping, so
spacing and small type shrink with the screen's height (`--vh` clamps) and every slide must fit down to 375 × 553
(320 × 568 too). Once built, phones scroll `<body>`, not the page, so the
browser's address bar stays put instead of moving mid-swipe; `<body>` starts 1px above the screen, or Chrome would
treat it as the page again (its implicit root scroller). Desktop and tablet layouts are untouched by it.

**Content**: client sites in `src/data/clients.ts`, personal projects in `src/data/lab.ts` (text written per
language as `{ pl, en }`); the rest of the copy is in `src/i18n/pl.ts` and `src/i18n/en.ts`, typed by `Copy` in
`src/i18n/index.ts`. Components read it through `copy(Astro.currentLocale)` (Astro's `i18n` config: Polish at `/`,
English at `/en/`). Scripts hold no copy: what they need is in `data-*` attributes (the reel's wrong endings, the
build's screen-reader messages). Section ids stay Polish in both languages: they are CSS and JS hooks. The raw
page's first line links to the other language and the build takes it away; the nav and the footer link it too.
Each language has its link card (`public/img/og.png`, `og-en.png`: the built hero at 1200 × 630, retake after hero
changes). Fonts are self-hosted Archivo (`src/fonts/`, no Google requests).

## Project rules

- Client screenshots (`public/img/work/*.webp`, used by `peek.js`): rewrite and blur phone numbers, e-mail
  addresses and other people's names before capture. Sites that are offline are captured from their repos' dev
  servers.
- Motion on the built page is timed (about a second), triggered by scrolling into view, never scroll-linked.
  Keep reduced-motion paths working: each module has one.
- Copy is Polish and English; code, comments and docs are English. Every copy change goes into both languages and
  is checked in both: the posters fit lines to the width (`text-fit`), so a shorter line is set bigger and taller.
  Keep each fitted line about as long as its Polish one, keep the hero greeting's ASCII `...` (the caret pauses on
  it), keep the reel's wrong endings narrower than the heading's last line, and re-measure the O mnie lockup's
  `--lockup-ratio` and `--descender-room` (`site-slides.css`: a first-line descender must clear the letters
  below; the last line's descenders must stay on the slide, in Firefox too, where `fit.js` sets the lines about
  2% larger) after changing that heading. Every slide must still fit one screen (Phones,
  above; desktop down to 1280 × 600 and 1024 × 576).
