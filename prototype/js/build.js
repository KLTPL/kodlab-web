// The build: turns the raw HTML page into the designed site, live, in under four seconds.
// Sequence: link → button → wind-up → release → typography → layout → ready.
// The status line narrates each step in plain words; every morph is a view transition.

import { createBuildUi } from './build-ui.js';
import { morph, ms, release, skipMorph, until, wait, windUp } from './effects.js';
import { refit } from './fit.js';

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const el = {
  nav: $('.nav'),
  wordmark: $('.wordmark'),
  status: $('.status'),
  triggerRow: $('.trigger-row'),
  trigger: $('.trigger'),
  site: $('#strona'),
  unbuild: $('.unbuild'),
};
const RAW = { status: el.status.textContent, trigger: el.trigger.textContent };
const STEPS = ['is-winding', 'is-typeset', 'has-base', 'is-laid-out', 'is-finishing', 'is-built'];
const decimal = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const READY = 'Ta już jest gotowa.';
const STEP_MS = 600 + 120; // one morph: the spring plus the reading-order stagger (build.css)

let controller = null;

export const isBuilding = () => controller !== null;
export const skip = () => controller?.abort(new DOMException('Build skipped', 'AbortError'));

export async function build(fontsReady) {
  if (controller) return;
  controller = new AbortController();
  const { signal } = controller;
  const ui = createBuildUi(skip);
  scrollTo(0, 0);
  root.classList.add('is-building');
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await until(fontsReady, signal);
      await morph(() => applyBuilt(READY), signal);
      finish(READY, ui);
    } else {
      finish(await sequence(signal, fontsReady), ui);
    }
  } catch (error) {
    if (!signal.aborted) throw error;
    finish(READY, ui);
  } finally {
    controller = null;
  }
}

async function sequence(signal, fontsReady) {
  const started = performance.now();
  const { trigger, triggerRow, status, nav } = el;
  // A morph's DOM update runs a moment after it is requested; a skip in between must not undo it.
  const step = (update) => morph(() => {
    if (!signal.aborted) update();
  }, signal);

  // 1. The link turns out to be a button.
  trigger.classList.add('is-button');
  await wait(300, signal);

  // 2. Wind-up: the button closes into a circle, the page steps back, a ring spins up and closes.
  trigger.classList.add('is-spinning');
  root.classList.add('is-winding');
  await wait(150, signal);
  await until(Promise.all([windUp(trigger, 900), Promise.race([fontsReady, wait(1500)])]), signal);
  await wait(80, signal);

  // 3. Release: the ripple leaves the button; the type is set while it travels.
  release(trigger);
  await wait(100, signal);
  await step(() => {
    triggerRow.hidden = true;
    root.classList.replace('is-winding', 'is-typeset');
    status.textContent = 'Najpierw krój pisma.';
    refit();
  });
  await wait(150, signal);

  // 4. Layout: the hero takes its grid and the navigation drops in.
  await step(() => {
    root.classList.add('has-base', 'is-laid-out');
    nav.hidden = false;
    status.textContent = 'Teraz układ.';
    refit();
  });
  await wait(150, signal);

  // 5. Ready: the status line reports the build time; the rest of the page switches on.
  const total = performance.now() - started + ms(STEP_MS);
  const done = `${READY} Zbudowana w\u00a0${decimal.format(total / 1000)}\u00a0s.`;
  root.classList.add('is-finishing');
  await step(() => applyBuilt(done));
  return done;
}

/** The built state, as one DOM update. Safe to apply more than once. */
function applyBuilt(statusText) {
  el.triggerRow.hidden = true;
  el.nav.hidden = false;
  el.status.textContent = statusText;
  el.site.removeAttribute('hidden');
  root.classList.remove('is-winding');
  root.classList.add('is-typeset', 'has-base', 'is-laid-out', 'is-built');
  refit();
}

/** Puts the page in its final built state, whether the sequence completed or was skipped. */
function finish(statusText, ui) {
  skipMorph();
  for (const animation of el.trigger.getAnimations({ subtree: true })) animation.cancel();
  for (const node of document.querySelectorAll('.ripple')) node.remove();
  applyBuilt(statusText);
  el.unbuild.hidden = false;
  root.classList.remove('is-building', 'is-finishing');
  ui.done('Strona zbudowana.');
  el.wordmark.tabIndex = -1;
  el.wordmark.focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent('kodlab:built'));
}

/** Takes the CSS away again: the whole document is shown as raw HTML, ready to be rebuilt. */
export function unbuild() {
  root.classList.remove(...STEPS);
  el.nav.hidden = true;
  el.status.textContent = RAW.status;
  el.trigger.replaceChildren(RAW.trigger);
  el.trigger.classList.remove('is-button', 'is-spinning');
  el.triggerRow.hidden = false;
  el.unbuild.hidden = true;
  el.wordmark.removeAttribute('tabindex');
  refit();
  scrollTo(0, 0);
  el.trigger.focus();
  document.dispatchEvent(new CustomEvent('kodlab:raw'));
}
