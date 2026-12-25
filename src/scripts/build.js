// The build: turns the raw HTML page into the designed site, live.
// Sequence: grey button → pill → wind-up → release → the page prints as plain HTML, top to bottom →
// the design goes on in one brushstroke from the footer up, the view sweeping back to the top, the
// slides only a blur on the way → the hero last: its plain name grows into the poster, letter by letter,
// and the rest falls into place around it. The motion runs on springs and eased curves; the design's
// arrival and the hero's are view transitions.

import { createBuildUi } from './build-ui.js';
import { morph, ms, release, skipMorph, until, wait, windUp } from './effects.js';
import { refit } from './fit.js';
import { returnToPlace } from './place.js';
import { print } from './print.js';
import { forget, remember } from './remember.js';
import { createScrollSpring } from './scroll-spring.js';
import { stroke } from './stroke.js';

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const el = {
  intro: $('.intro'),
  langRaw: $('.lang-raw'),
  nav: $('.nav'),
  wordmark: $('.wordmark'),
  lede: $('.lede'),
  ledeBuilt: $('.lede-built'),
  triggerRow: $('.trigger-row'),
  trigger: $('.trigger'),
  site: $('#strona'),
  footer: $('.footer'),
  // The footer's "Pokaż bez CSS"; the navigation's "Zbuduj od zera" shows and hides with the navigation.
  unbuild: $('.footer .unbuild'),
};
const sections = [...document.querySelectorAll('main > section')];
const parts = [el.intro, ...sections, el.footer];
const RAW = { lede: [...el.lede.childNodes], trigger: el.trigger.textContent };
const STEPS = ['is-winding', 'is-typeset', 'has-base', 'is-laid-out', 'is-built'];

let controller = null;
let camera = null;
const animations = [];

export const isBuilding = () => controller !== null;
export const skip = () => controller?.abort(new DOMException('Build skipped', 'AbortError'));

export async function build(fontsReady) {
  if (controller) return;
  controller = new AbortController();
  const { signal } = controller;
  const ui = createBuildUi();
  camera = createScrollSpring(ms(350) / 1000);
  scrollTo(0, 0);
  root.classList.add('is-building');
  document.dispatchEvent(new CustomEvent('kodlab:building'));
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await until(fontsReady, signal);
      await morph(applyBuilt, signal);
    } else {
      await sequence(signal, fontsReady);
    }
    finish(ui);
  } catch (error) {
    // A failed step must not leave the page half-built and unscrollable: the visitor gets the
    // finished page either way, and an error other than the skip still surfaces.
    finish(ui);
    if (!signal.aborted) throw error;
  } finally {
    controller = null;
  }
}

async function sequence(signal, fontsReady) {
  const { trigger, triggerRow } = el;
  // The last step's letters: they come while the first ones play.
  const letters = import('./wordmark/morph.js');

  // 1. The plain grey button turns into the design's pill.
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
  // The link to the other language goes with the button, but keeps its line until the hero clicks in, which
  // carries the name up into it.
  el.langRaw.style.visibility = 'hidden';
  root.classList.remove('is-winding');
  await print(el.site, camera, signal, animations);
  await until(Promise.race([fontsReady, wait(1500)]), signal);
  await wait(100, signal);

  // 4. The design goes on in one brushstroke, from the footer up to the hero.
  root.classList.add('has-base');
  camera.stop();
  await stroke(el.intro, el.site, [...sections, el.footer], signal);

  // 5. The hero, open to the full screen: the plain name grows into the poster, the greeting goes and
  // the navigation drops in as the name lands (build.css).
  // It is the one part shown whole: the slides are left for the visitor to scroll to.
  const { flyLetters, readRaw } = await until(letters, signal);
  const raw = readRaw();
  let landing = null;
  name({ nav: el.nav, lede: el.lede });
  await morphStep(signal, () => {
    el.nav.hidden = false;
    el.langRaw.hidden = true;
    greet(true);
    el.intro.classList.add('is-styled');
    root.classList.add('is-typeset', 'is-laid-out');
    refit();
    landing = flyLetters(signal, { raw });
  });
  await until(landing, signal);
}

/** The raw page greets the visitor with its own line; the hero has another, typed out once it is built. */
function greet(built) {
  if (built) el.lede.replaceChildren(el.ledeBuilt.content.cloneNode(true));
  else el.lede.replaceChildren(...RAW.lede);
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
  el.langRaw.hidden = true;
  el.nav.hidden = false;
  greet(true);
  el.site.removeAttribute('hidden');
  // The height the brushstroke opened the hero to; the built design gives it the same.
  el.intro.style.removeProperty('min-block-size');
  for (const part of parts) part.classList.add('is-styled');
  el.unbuild.hidden = false;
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
  // Built phones scroll <body> instead (site-phone.css), and it comes back where the page was last taken apart.
  document.body.scrollTo({ top: 0, behavior: 'instant' });
  root.classList.remove('is-building');
  ui.done();
  el.wordmark.tabIndex = -1;
  el.wordmark.focus({ preventScroll: true });
  remember();
  document.dispatchEvent(new CustomEvent('kodlab:built'));
}

/**
 * Opens the page built, without the build: the visitor built it earlier in this tab and has reloaded it or come
 * back to it (remember.js). The page stays hidden (build.css) until the fonts are in, so the text does not swap,
 * and shows on the slide the visitor left (place.js). Focus stays where the browser puts it; nothing is announced.
 */
export async function restore(fontsReady) {
  applyBuilt();
  await Promise.race([fontsReady, wait(1500)]);
  returnToPlace();
  root.classList.remove('is-restoring');
  document.dispatchEvent(new CustomEvent('kodlab:built'));
}

/** Takes the CSS away again: the whole document is shown as raw HTML, ready to be rebuilt. */
export function unbuild() {
  // While the page is still this tall: Firefox would go on showing where the shorter one cuts the scroll off.
  scrollTo({ top: 0, behavior: 'instant' });
  root.classList.remove(...STEPS);
  for (const part of parts) part.classList.remove('is-styled');
  el.nav.hidden = true;
  greet(false);
  el.trigger.replaceChildren(RAW.trigger);
  el.trigger.classList.remove('is-button', 'is-spinning');
  el.triggerRow.hidden = false;
  el.langRaw.hidden = false;
  el.langRaw.style.removeProperty('visibility');
  el.unbuild.hidden = true;
  el.wordmark.removeAttribute('tabindex');
  forget();
  refit();
  scrollTo({ top: 0, behavior: 'instant' });
  el.trigger.focus();
  document.dispatchEvent(new CustomEvent('kodlab:raw'));
}
