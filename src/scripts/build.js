// The build: turns the raw HTML page into the designed site, live.
// Sequence: link → button → wind-up → release → the page prints as plain HTML, top to bottom →
// the design goes on from the footer up, a slide per beat, seen only at the edge as the view
// drifts back up → the hero last, the one part shown whole. A caption says what is happening in
// plain words; the motion runs on springs, the hero's morph is a view transition.

import { createBuildUi } from './build-ui.js';
import { morph, ms, release, skipMorph, until, wait, windUp } from './effects.js';
import { refit } from './fit.js';
import { print } from './print.js';
import { createScrollSpring, maxScroll, pageTop } from './scroll-spring.js';

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const el = {
  intro: $('.intro'),
  nav: $('.nav'),
  wordmark: $('.wordmark'),
  lede: $('.lede'),
  status: $('.status'),
  triggerRow: $('.trigger-row'),
  trigger: $('.trigger'),
  site: $('#strona'),
  footer: $('.footer'),
  unbuild: $('.unbuild'),
};
const sections = [...document.querySelectorAll('main > section')];
const parts = [el.intro, ...sections, el.footer];
const RAW = { status: el.status.textContent, trigger: el.trigger.textContent };
const STEPS = ['is-winding', 'is-typeset', 'has-base', 'is-laid-out', 'is-built'];
/** While the slides go on, the edge between raw and built stays this far down the screen. */
const EDGE_AT = 0.5;
/** A slide turns once the view is nearly at it (about LEAD ms), and the next one starts moving
    BEAT ms later; each grows into place over GROW ms. */
const BEAT = 480;
const LEAD = 220;
const GROW = 600;

let controller = null;
let camera = null;
const animations = [];

export const isBuilding = () => controller !== null;
export const skip = () => controller?.abort(new DOMException('Build skipped', 'AbortError'));

export async function build(fontsReady) {
  if (controller) return;
  controller = new AbortController();
  const { signal } = controller;
  const ui = createBuildUi(skip);
  camera = createScrollSpring(ms(350) / 1000);
  scrollTo(0, 0);
  root.classList.add('is-building');
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await until(fontsReady, signal);
      await morph(applyBuilt, signal);
    } else {
      await sequence(signal, fontsReady, ui);
    }
    finish(ui);
  } catch (error) {
    if (!signal.aborted) throw error;
    finish(ui);
  } finally {
    controller = null;
  }
}

async function sequence(signal, fontsReady, ui) {
  const { trigger, triggerRow } = el;

  // 1. The link turns out to be a button.
  trigger.classList.add('is-button');
  await wait(300, signal);

  // 2. Wind-up: the button closes into a circle, the page steps back, a ring spins up and closes.
  trigger.classList.add('is-spinning');
  root.classList.add('is-winding');
  await wait(150, signal);
  await until(windUp(trigger, 550), signal);
  await wait(80, signal);

  // 3. Release: the ripple leaves the button and the rest of the page prints, top to bottom.
  release(trigger);
  await wait(120, signal);
  triggerRow.hidden = true;
  root.classList.remove('is-winding');
  ui.say('Najpierw treść.');
  await print(el.site, camera, signal, animations);
  await until(Promise.race([fontsReady, wait(1500)]), signal);
  await wait(100, signal);

  // 4. The design goes on from the footer up, one slide per beat. Kontakt takes the footer with it.
  ui.say('Teraz wygląd, od dołu.');
  root.classList.add('has-base');
  for (const [index, slide] of [...sections].reverse().entries()) {
    // The view leads: the slide's raw text is in place above the edge before it turns.
    await approach(pageTop(slide) - innerHeight * EDGE_AT, signal);
    stack(slide, index === 0 ? el.footer : null);
    await wait(BEAT - LEAD, signal);
  }

  // 5. Last, the hero: the same morph as the old build's layout step, the type and grid at once.
  // It is the one part shown whole: the slides are left for the visitor to scroll to.
  await glide(0, signal);
  name({ wordmark: el.wordmark, nav: el.nav, lede: el.lede, status: el.status, below: sections[0] });
  await morphStep(signal, () => {
    el.nav.hidden = false;
    el.status.hidden = true;
    el.intro.classList.add('is-styled');
    root.classList.add('is-typeset', 'is-laid-out');
    refit();
  });
}

/**
 * One slide goes on, at the edge between the raw page above and the built slides below. Its raw
 * text turns into the slide's colour in place, and the slide grows down from there, pushing the
 * slides built before it down and out of view, while its content rises in. The view keeps the
 * edge at EDGE_AT: only the top of each slide is ever on screen during the build.
 * Nothing waits for the motion to end, so the next slide can start while this one settles.
 */
function stack(slide, alsoStyle) {
  const followers = parts.slice(parts.indexOf(slide) + 1);
  const before = slide.offsetHeight;
  slide.classList.add('is-styled');
  alsoStyle?.classList.add('is-styled');
  refit();
  const grow = slide.offsetHeight - before;
  const easing = getComputedStyle(root).getPropertyValue('--spring').trim();
  const timing = { duration: ms(GROW), easing, fill: 'backwards' };

  animations.push(slide.animate(
    [{ clipPath: `inset(0 0 ${Math.max(0, grow)}px 0)` }, { clipPath: 'inset(0 0 0 0)' }], timing,
  ));
  // Added on top of any push still running from the beat before, so nothing jumps.
  for (const node of followers) {
    animations.push(node.animate(
      [{ translate: `0 ${-grow}px` }, { translate: '0 0' }], { ...timing, composite: 'add' },
    ));
  }
  [...slide.children].forEach((child, index) => {
    animations.push(child.animate(
      [{ opacity: 0, translate: '0 2rem' }, { opacity: 1, translate: '0 0' }],
      { duration: ms(500), delay: ms(140 + index * 70), easing, fill: 'backwards', composite: 'add' },
    ));
  });
  // The slide's top stays put, but the page below it grew: re-aim within the new scroll range.
  camera.to(Math.max(0, Math.min(maxScroll(), pageTop(slide) - innerHeight * EDGE_AT)));
}

/**
 * Sends the view towards `y` and resolves once it is nearly there (within a tenth of the screen),
 * or after twice LEAD on a machine too slow to keep up.
 */
function approach(y, signal) {
  const target = Math.max(0, Math.min(maxScroll(), y));
  camera.to(target);
  const deadline = performance.now() + ms(LEAD * 2);
  return until(new Promise((resolve) => {
    const check = (now) => {
      if (Math.abs(scrollY - target) < innerHeight * 0.1 || now > deadline) resolve();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }), signal);
}

/**
 * Rides the view to `y`. Stops once the spring is all but there: a view transition freezes the
 * screen next, so the last few pixels of the glide would never be seen.
 */
async function glide(y, signal) {
  await until(Promise.race([camera.to(Math.max(0, Math.min(maxScroll(), y))), wait(420)]), signal);
  camera.stop();
}

/** Gives elements their view-transition names for one step; morphStep clears them after. */
function name(map) {
  for (const [vtName, node] of Object.entries(map)) node.style.viewTransitionName = vtName;
}

function clearNames() {
  for (const node of document.querySelectorAll('[style*="view-transition-name"]')) {
    node.style.removeProperty('view-transition-name');
  }
}

async function morphStep(signal, update) {
  try {
    // A morph's DOM update runs a moment after it is requested; a skip in between must not undo it.
    await morph(() => {
      if (!signal.aborted) update();
    }, signal);
  } finally {
    clearNames();
  }
}

/** The built state, as one DOM update. Safe to apply more than once. */
function applyBuilt() {
  el.triggerRow.hidden = true;
  el.nav.hidden = false;
  el.status.hidden = true;
  el.site.removeAttribute('hidden');
  for (const part of parts) part.classList.add('is-styled');
  root.classList.remove('is-winding');
  root.classList.add('is-typeset', 'has-base', 'is-laid-out', 'is-built');
  refit();
}

/** Puts the page in its final built state, whether the sequence completed or was skipped. */
function finish(ui) {
  skipMorph();
  camera.stop();
  for (const animation of animations.splice(0)) animation.cancel();
  for (const animation of el.trigger.getAnimations({ subtree: true })) animation.cancel();
  for (const node of document.querySelectorAll('.ripple')) node.remove();
  clearNames();
  applyBuilt();
  scrollTo({ top: 0, behavior: 'instant' });
  el.unbuild.hidden = false;
  root.classList.remove('is-building');
  ui.done('Strona zbudowana.');
  el.wordmark.tabIndex = -1;
  el.wordmark.focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent('kodlab:built'));
}

/** Takes the CSS away again: the whole document is shown as raw HTML, ready to be rebuilt. */
export function unbuild() {
  root.classList.remove(...STEPS);
  for (const part of parts) part.classList.remove('is-styled');
  el.nav.hidden = true;
  el.status.textContent = RAW.status;
  el.status.hidden = false;
  el.trigger.replaceChildren(RAW.trigger);
  el.trigger.classList.remove('is-button', 'is-spinning');
  el.triggerRow.hidden = false;
  el.unbuild.hidden = true;
  el.wordmark.removeAttribute('tabindex');
  refit();
  scrollTo({ top: 0, behavior: 'instant' });
  el.trigger.focus();
  document.dispatchEvent(new CustomEvent('kodlab:raw'));
}
