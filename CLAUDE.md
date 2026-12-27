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
  tapering curve, motion-blurred by speed (not in Safari, too slow for it: `motion/blur.js`); as the view eases into
  the top, the hero opens to full screen height in the same swipe. Last, the raw page's small Times name grows into the poster letter by letter
  (`wordmark/morph.js`, on a canvas over the page; the matched outlines are `glyphs.json`, made by `extract-glyphs.py`),
  while the greeting and the navigation change places in a view transition (`build.css`).
- Esc aborts the shared `AbortController` (no on-screen controls or captions during the build); every wait goes through `until`/`wait` so it can
  be cut short. Reduced motion skips straight to the built state.
- Dispatches `kodlab:building` at its start and `kodlab:built` at its end. Two ways back (`undo.js`), both ending in
  `unbuild()`, which reverts to raw and dispatches `kodlab:raw`: the nav's "Zbuduj od zera" plays the last step backwards;
  the footer's "Pokaż bez CSS", or the loose corner at the end of the page, peels the design off like a sticker (`peel.js`).
- Built once per tab: a finished (or skipped) build is remembered in `sessionStorage` (`remember.js`), so a reload
  opens the page built (`restore()`, no build). An inline script in `Base.astro`'s `<head>` sets `is-restoring`,
  which hides `<body>` until then, so the raw page never flashes. `unbuild()` forgets it. `place.js` saves the slide
  on `pagehide` and jumps back to it before the page shows; the browser's own scroll restoration is off (Firefox
  replays it as a smooth scroll after the page shows, which the slides cut short). It also keeps the slide when a phone
  is turned: upright `<body>` scrolls, on its side the page does.
- Durations are written at nominal speed and pass through `ms()`; `PACE` in `effects.js` sets the whole
  build's speed. Change the pace there, not per animation.

**After the build** (independent modules mounted in `main.js`, idle until the page is built):
- `arrivals.js`: the one rule for when a slide's own motion plays. Register it with `entrance()`: it starts once the slide
  is in front of the visitor and the page about to rest, plays once per build, and starts over if it was left early. A
  slide passed on a jump or seen on the wall keeps waiting on its first frame.
- `motion/`: what the modules share. `live.js` (`whileBuilt`, frame loops that sleep, waits and tweens that end with an
  `AbortSignal`), `spring.js` (response and damping; also as a CSS `linear()`), `blur.js`, `gl.js` (WebGL 2 without a
  library), `touch.js` (whose a finger is: Safari on iPhone turns a sideways drag into a scroll in spite of
  `touch-action: pan-y` and cancels the pointer, unless its first `touchmove` is prevented; whatever a finger drags
  needs this; `follow()` asks at that first move whether the finger is the page's). WebGL and the bigger parts are
  imported when their slide is near, and each has a plain fallback.
- `wall.js` (+ `wall-camera.js`, `wall-posters.js`): on desktop and on phones, the button in the corner or the 0 key steps
  back to all slides hanging on one wall; pick one and walk up to it. It replaces the nav's section links;
  a dot before a name marks a slide that has not filled the screen yet (`wall-visits.js`, kept per tab by `remember.js`);
  phones have the button in the top right corner: every slide's first line leaves it free
  (`--beside-wall` in `site-phone.css`) but O mnie's, where the button steps aside. Tablets have no wall, and keep the links. `swipe-hint.js`: with the links gone,
  an arrow at the phone hero's foot says there is more below, until the first swipe. `jump.js`: section links, Home and End travel in one blurred brushstroke.
- `wordmark/ink.js` + `gel.js`: the hero's name is wet ink, a blue and a red plate slipping apart. It lands with a ripple,
  the pointer drags it, a press (`ink-touch.js`: a finger or the mouse's button) dents it and lets a ripple go as it
  lifts, and it trails behind a page that scrolls. A finger that rests first or goes sideways drags it; a swipe is the
  page's. Out of view it sleeps.
- `lede-type.js`: the raw page has its own greeting; the hero's (a `<template>` in `Intro.astro`) swaps in as the
  hero lands (`build.js`). It is blank until the page is built, then a caret types it out, stops a second
  on "internetowe.", adds two dots and types "i nie tylko." below. The text is never changed: the untyped rest is
  a transparent CSS highlight, so lines never reflow and screen readers get the whole paragraph.
- `slides.js`: on desktop (fine pointer, ≥ 64rem × 36rem, no reduced motion) one wheel/key gesture (← → as well as ↑ ↓) moves one
  slide on a spring and sets `has-slides`; until the first, a mouse rolls its wheel at the hero's foot, since the slides are
  there to be played with; elsewhere CSS scroll snap applies (`site.css`; on phones mandatory,
  one slide per swipe, from `site-phone.css`). Resizing keeps the visitor on the slide they are on, and
  the page follows the keyboard's focus to another slide.
- `offer-art.js` + `offer-art-layout.js`: the Oferta slide's SVG line art, laid out in JS from measured column
  and heading boxes, drawn stroke by stroke by a pencil. On a phone (`offer-art-phone.js`) the line runs under each
  service as on ruled paper, beats through the heart on the third, and stops short on a fourth. `offer-pencil.js`: the
  visitor then draws on the slide. With a mouse, the pencil comes to the pointer. Under a finger (`offer-finger.js`) it
  taps twice to be noticed and is taken from the end of its line; up or down is always the page's, unless the finger has
  the pencil itself. `offer-clear.js`: a button, there once something is drawn, clears the slide.
- `lab-deal.js`: where all Lab plates fit one screen, and on phones, they come in as a pile and are dealt to their places.
  `lab.js` + `lab-timeline.js` + `lab-models/`: each plate's line drawing acts its project out (a few seconds, once);
  then it is a toy (`lab-toys.js` + `lab-toys/`, one per project, by `data-model`), with a button for the keyboard. On a
  touch screen (`lab-finger.js`) a finger does what the mouse does, and a hand (`lab-hand.js`) plays each toy once and then
  waits on what is loose in it: without it the drawings look like links. With a mouse (`lab-demo.js`) the hand comes to one
  drawing only, once the Lab is quiet, makes one move and goes; not to a visitor who has pressed a toy already. A drawing's markup is its last frame, so reduced motion just shows it. Windows take the height the screen leaves (up to 16:10) so both rows
  fit; drawings are 320 × 200 but only the band y 20–180 is sure to show, so keep what matters inside it. On phones
  the plates are a sideways track that `lab-swipe.js` moves one plate per swipe (the native fling skipped several) or per tap on its two arrows.
- `about-reel.js`: the O mnie heading's last word reads "wczoraj."; once the line is fully in view a red pen
  crosses it out and the line moves up to "lat.", crossed out in turn, then lands on "podstawówki.", which the pen
  underlines (the underline stays). The reel is an aria-hidden copy laid over the line, sized from widths and
  placed by baselines, because `text-fit` grows the type without changing its computed font size or letter spacing.
- `about-plane.js` + `plane/`: once the reel has landed, the crossed-out endings fold into a paper plane (WebGL) in the
  slide's empty corner, on a phone in the gap above the text. Pulled back, it shows the flight it would make as a dashed
  line (`flight.js` works both out at once: the harder the pull, the more loops), and let go it flies that line; swung
  ahead, it goes with the hand; a click, Enter or Space leaves the throw to it. Until the visitor comes to it, it asks to
  be thrown: it strains back and darts ahead by itself, three times (`invite.js`). A finger on it never scrolls the page; only a
  long swipe up turns the slide (`hand.js`). The red pen marks the flight as at school
  (`grade.js`, which needs the strokes of every mark in `about.plane.grades`). `layout.js` finds its place: where the gap
  is under 72px, as on the shortest phones, there is no plane.
- `contact.js` + `contact/`: Kontakt. "Gotowe." is stamped by a stamp in 3D with smoke (`stamp*.js`, `smoke.js`); the hit
  rings the string under the address, which the pointer plucks too (`string.js`; a finger on the address never scrolls
  the page); the address, a mail link on the raw page, is a copy button once built (`copy.js`; its markup is the `<template>` in `Contact.astro`).
- `peek.js`: hover/focus preview card of client screenshots on the Realizacje list, a sheet of paper where there is WebGL
  (`paper.js`). `work-tap.js`: on phones and
  every touch screen (`hover: none`), a tap on a row, or its plus (a button), opens its screenshot under it instead. `reveal.js`: list rows come into focus on scroll. `fit.js`:
  fallback for `text-fit`. `bar-color.js`: a phone browser's bar takes the slide's colour.

**Styles**: `build.css` (build-time UI), `built-base.css`, `site.css` (tokens, hero, shared slide rules, footer),
`site-slides.css` (one composition per poster slide), `site-work.css` + `site-work-tap.css` (Realizacje, and its tap list), `site-offer-art.css`,
`site-lab.css` + `site-lab-models.css` (Lab plates and their drawings), `site-about-reel.css`, `site-about-plane.css`,
`site-lede-type.css`, `site-contact.css` (the string and the copy button), `site-wall.css`, `site-peel.css`, `site-details.css` (selection
colours, the redrawn underline; `--field` and `--marker` are each slide's colours), `site-phone.css`.

**Phones** (`width < 36rem`, all in `site-phone.css`): after 2020.works on a small screen, each slide makes one
gesture at full size and sets the rest small. The hero stands "KodLab" on its side, full screen height (rotated,
so `text-fit` still works along its length; the build's last step swings it round); Oferta is ruled paper, four rows
over the statement; the client list is a catalogue with tap previews; Lab plates are a sideways swipe; the address fills
Kontakt. Each slide is
exactly one screen (`100 * var(--vh)`, measured by `screen-height.js`: Firefox on Android gets `dvh` wrong here), the footer included, and snaps one per swipe: a slide taller than the screen breaks the snapping, so
spacing and small type shrink with the screen's height (`--vh` clamps) and every slide must fit down to 375 × 553
(320 × 568 too). Once built, phones scroll `<body>`, not the page, so the
browser's address bar stays put instead of moving mid-swipe; `<body>` starts 1px above the screen, or Chrome would
treat it as the page again (its implicit root scroller). Desktop and tablet layouts are untouched by it.

**Adding a Lab project**: a plate is something to play with, on a phone as much as with a mouse. Each has all of this:
1. Its entry in `src/data/lab.ts`, first in the list, with a new `LabModel`. `pnpm check` now fails until steps 2 and 3
   are whole.
2. A drawing in `lab-models/` that tells in a few seconds what the project does, and rests on its last frame.
3. A toy in `lab-toys/` that goes on from that frame and does the project's own thing (`contract.ts` says what each method
   is for). The same play works by mouse and by finger: whatever the mouse finds by hovering stands in view where
   `by.finger`, `reach()` says what a finger can take hold of, with `by.slack` around it, and `hint()` gives the hand a
   gesture that shows the toy at its best.
4. Room: the desktop slide's cells and the pile (`site-lab.css`, `lab-deal.js`) are made for seven plates.
Done when, at 390 × 844 with touch, after its story: the hand plays the toy and rests on something loose, in full view; a
finger taking that thing moves neither the page nor the track; a quick sideways swipe elsewhere on the window still turns
the plate; and nothing asks for frames once it has settled.

**Content**: client sites in `src/data/clients.ts`, personal projects in `src/data/lab.ts` (text written per
language as `{ pl, en }`); the rest of the copy is in `src/i18n/pl.ts` and `src/i18n/en.ts`, typed by `Copy` in
`src/i18n/index.ts`. Components read it through `copy(Astro.currentLocale)` (Astro's `i18n` config: Polish at `/`,
English at `/en/`). Scripts hold no copy: what they need is in `data-*` attributes (the reel's wrong endings, the
plane's marks, the build's screen-reader messages). Section ids stay Polish in both languages: they are CSS and JS
hooks. The raw page's first line links to the other language and the build takes it away; the nav and the footer link it too.
Each language has its link card (`public/img/og.png`, `og-en.png`: the built hero at 1200 × 630, retake after hero
changes). Fonts are self-hosted Archivo (`src/fonts/`, no Google requests).

## Project rules

- Client screenshots (`public/img/work/*.webp`, used by `peek.js`): rewrite and blur phone numbers, e-mail
  addresses and other people's names before capture. Sites that are offline are captured from their repos' dev
  servers.
- The live site sends a Content-Security-Policy (`public/_headers`) that blocks whatever comes from another domain:
  analytics, embeds, web fonts, a form service. `pnpm dev` and `pnpm preview` send no headers, so what it blocks works
  locally and breaks only on the live site. Allow a new origin there first, and test with a server that sends the
  headers of `dist/_headers`. A script written into the page is allowed by its hash, worked out at every build
  (`src/integrations/csp-hash.mjs`); inline handlers (`onclick="…"`) are blocked.
- Motion on the built page is timed (about a second), triggered by scrolling into view (through `entrance()`), never
  scroll-linked. Each slide has one trick of its own; do not repeat one slide's trick on another.
  Keep reduced-motion paths working: each module has one.
- Copy is Polish and English; code, comments and docs are English. Every copy change goes into both languages and
  is checked in both: the posters fit lines to the width (`text-fit`), so a shorter line is set bigger and taller.
  Keep each fitted line about as long as its Polish one, keep the hero greeting's ASCII `...` (the caret pauses on
  it), keep the reel's wrong endings narrower than the heading's last line, and re-measure the O mnie lockup's
  `--lockup-ratio` and `--descender-room` (`site-slides.css`: a first-line descender must clear the letters
  below; the last line's descenders must stay on the slide, in Firefox too, where `fit.js` sets the lines about
  2% larger) after changing that heading. Every slide must still fit one screen (Phones,
  above; desktop down to 1280 × 600 and 1024 × 576).
