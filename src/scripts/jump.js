// Every jump on the built page is a brushstroke, like the build's (stroke.js): a link to a slide and the Home and End
// keys carry the page there in one swipe, smeared by its speed, instead of the browser's smooth scroll past everything on
// the way. A single slide's step keeps its spring (slides.js) and gets a light smear at top speed.
// The visitor can take over at any moment. With reduced motion, jumps are the browser's own.

import { cubicBezier } from './curves.js';
import { createBlur } from './motion/blur.js';
import { calm, clamp, loop, onEnd, scroller, whileBuilt } from './motion/live.js';

const EASE = cubicBezier(0.6, 0, 0.4, 1);
/** The strongest smear of a single step, and its share of the speed. */
const STEP = { most: 7, share: 0.55 };
/** A frame that takes longer than this many ms is late; after three in a row the page goes on without the blur. */
const LATE = 45;

let sweep = null;
let sharp = false; // this machine cannot keep up with the blur: a sharp page that moves beats a smeared one that stalls

/** The smear over the whole page. `update` takes px/ms. */
function createSmear(most) {
  const blurs = ['.intro', '#strona'].map((selector) => createBlur(document.querySelector(selector), most));
  let [last, late] = [0, 0];
  const update = (speed) => { for (const blur of blurs) blur.update(speed); };
  return {
    update(speed) {
      const now = performance.now();
      late = now - last > LATE && now - last < 1000 ? late + 1 : 0;
      last = now;
      sharp ||= late > 2;
      update(sharp ? 0 : speed);
    },
    remove() { for (const blur of blurs) blur.remove(); },
  };
}

/** Where a slide starts, for sweepTo. */
export const topOf = (node) => scroller().scrollTop + node.getBoundingClientRect().top;

/** Sweeps the page to `top`. Resolves true when it rests there, false when the visitor or another jump took over. */
export function sweepTo(top) {
  sweep?.abort();
  const box = scroller();
  const from = box.scrollTop;
  const distance = clamp(Math.round(top), 0, box.scrollHeight - box.clientHeight) - from;
  if (calm.matches || Math.abs(distance) < 2) {
    box.scrollTo({ top: from + distance, behavior: 'instant' });
    return Promise.resolve(true);
  }
  const run = new AbortController();
  const { signal } = run;
  sweep = run;
  const duration = 520 + 290 * Math.sqrt(Math.abs(distance) / innerHeight);
  const smear = createSmear();
  // The page is ours until it rests: the slides must not settle it on the way (slides.js), nor the browser snap it.
  addEventListener('scrollend', (event) => event.stopImmediatePropagation(), { capture: true, signal });
  box.style.scrollSnapType = 'none';
  const at = (t) => distance * EASE(clamp(t / duration, 0, 1));

  return new Promise((resolve) => {
    let t = 0;
    for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, () => run.abort(), { capture: true, signal, passive: true });
    loop(signal, (dt) => {
      // The clock is the swipe's own: a stalled frame pauses it instead of skipping a part.
      t += dt * 1000;
      box.scrollTo({ top: from + at(t), behavior: 'instant' });
      smear.update((at(t + 8) - at(t - 8)) / 16);
      if (t < duration) return true;
      run.abort();
      return false;
    })();
    onEnd(signal, () => {
      smear.remove();
      box.style.removeProperty('scroll-snap-type');
      if (sweep === run) sweep = null;
      resolve(t >= duration);
    });
  });
}

export function mountJump() {
  document.addEventListener('click', (event) => {
    if (calm.matches || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href^="#"]');
    const target = link && document.querySelector(link.hash);
    if (!target || !document.documentElement.classList.contains('is-built')) return;
    event.preventDefault();
    sweepTo(topOf(target)).then((there) => {
      if (!there) return;
      // As the browser does after a jump: the next Tab goes on from the slide.
      target.tabIndex = -1;
      target.focus({ preventScroll: true, focusVisible: false });
    });
  });

  whileBuilt((live) => {
    onEnd(live, () => sweep?.abort());
    if (calm.matches) return;
    const smear = createSmear(STEP.most);
    onEnd(live, () => smear.remove());
    let last = scroller().scrollTop;
    let speed = 0;
    const wake = loop(live, (dt) => {
      const now = scroller().scrollTop;
      const moved = now - last;
      last = now;
      // A sweep smears itself, and a page that is somewhere else all at once (off the poster wall) did not move at all.
      if (sweep || Math.abs(moved) > innerHeight / 2) speed = 0;
      else speed += (moved / (dt * 1000) - speed) * 0.5;
      smear.update(speed * STEP.share);
      return Math.abs(speed) > 0.02;
    });
    addEventListener('scroll', wake, { capture: true, passive: true, signal: live });
  });
}
