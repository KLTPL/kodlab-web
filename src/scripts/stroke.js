// Build, part 2: the design goes on in one brushstroke, from the footer up. It lands at the bottom
// of the screen, the whole design at once, wiping the raw page away from the bottom up (a view
// transition: the raw page is its old image). Then one swipe carries the page down the screen: the
// view climbs to the top of the page, and as it eases in, the raw hero opens to the full height of
// the screen, so the slides keep going down and out of view without a pause. The swipe picks up
// speed and slows down on one curve; what moves is blurred along the motion in proportion to its
// speed, so no slide can be read on the way.

import { cubicBezier } from './curves.js';
import { ms, until } from './effects.js';
import { refit } from './fit.js';
import { maxScroll } from './scroll-spring.js';

const root = document.documentElement;
const DURATION = 2700;
/** The swipe's travel over time: it picks up speed over its first half, then tapers off. */
const EASE = cubicBezier(0.6, 0, 0.4, 1);
/**
 * Blur (px of standard deviation) per px/ms of speed: about the smear of a camera shutter open for
 * 10 ms, a little over half a 60 Hz frame, so the motion reads as speed and not as a smudge.
 */
const BLUR_PER_SPEED = 3;
/** The ceiling the blur eases into at top speed, so it never sits flat on it. */
const BLUR_MAX = 24;
/** The most the swipe's clock moves in one frame, in ms: after a stall it resumes, not jumps. */
const MAX_STEP = 50;

/**
 * Styles `parts` (the slides and the footer, in page order, all inside `site`), then swipes: the
 * view climbs from the bottom of the page to the top while the raw `hero` above them opens to the
 * full height of the screen. Leaves the hero's height set inline, for the built state to take over
 * (build.js clears it).
 */
export async function stroke(hero, site, parts, signal) {
  const siteBlur = createBlur('stroke-blur', site);
  const heroBlur = createBlur('stroke-blur-hero', hero);
  let transition = null;
  try {
    transition = touchDown(() => {
      for (const part of parts) part.classList.add('is-styled');
      refit();
      scrollTo({ top: maxScroll(), behavior: 'instant' });
    });
    await until(touchedDown(transition), signal);
    await until(swipe(hero, siteBlur, heroBlur, signal), signal);
  } finally {
    transition?.skipTransition();
    root.classList.remove('is-touching-down');
    siteBlur.remove();
    heroBlur.remove();
  }
}

/**
 * The design lands: `update` runs inside a view transition whose old image, the raw page, is
 * wiped away from the bottom up (build.css). Without view transitions it simply applies.
 */
function touchDown(update) {
  if (!document.startViewTransition) {
    update();
    return null;
  }
  root.classList.add('is-touching-down');
  const transition = document.startViewTransition(update);
  transition.finished.finally(() => root.classList.remove('is-touching-down'));
  return transition;
}

/**
 * Resolves once the design is on and its wipe has started. A skipped wipe is no error: the browser
 * skips it in a hidden tab, or when the viewport resizes (mobile Chrome's toolbar), and the update
 * still applies, so the swipe goes on without the wipe.
 */
function touchedDown(transition) {
  if (!transition) return Promise.resolve();
  const wiping = transition.ready.catch((error) => {
    if (!['AbortError', 'InvalidStateError'].includes(error.name)) throw error;
  });
  return Promise.all([transition.updateCallbackDone, wiping]);
}

/**
 * One swipe. The slides travel the view's climb plus the hero's growth on one eased curve. The view
 * keeps pace with them until it is near the top, then eases to rest there as the hero takes over
 * the travel by growing: the two hand over gradually, so nothing jolts.
 */
function swipe(hero, siteBlur, heroBlur, signal) {
  const climb = scrollY;
  const closed = hero.offsetHeight;
  hero.style.minBlockSize = '100svh';
  const growth = hero.offsetHeight - closed;
  hero.style.minBlockSize = `${closed}px`;
  const travel = climb + growth;
  // How far the view has climbed once the slides have travelled `done`: all of it at first, then a
  // shrinking share over the last 2 × growth px, none at the very end. The page is always several
  // screens taller than the hero grows, so the handover starts well after the swipe does.
  const handover = 2 * growth;
  const climbed = (done) => {
    const easing = climb - growth;
    if (done <= easing) return done;
    const left = Math.max(0, easing + handover - done);
    return climb - (left * left) / (2 * handover);
  };
  const duration = ms(DURATION);
  const at = (t) => travel * EASE(Math.min(1, Math.max(0, t / duration)));
  let t = 0;
  let last = null;

  return new Promise((resolve) => {
    const frame = (now) => {
      if (signal.aborted) return;
      // The clock keeps the swipe's own time: a stalled frame (a busy main thread) pauses the swipe
      // instead of skipping part of it.
      t = Math.min(duration, t + Math.min(MAX_STEP, now - (last ?? now)));
      last = now;
      const done = at(t);
      hero.style.minBlockSize = `${closed + done - climbed(done)}px`;
      scrollTo({ top: climb - climbed(done), behavior: 'instant' });

      // Speeds in px per ms: the slides move with the whole travel, the hero only with the view.
      const step = 8;
      const [before, after] = [at(t - step), at(t + step)];
      siteBlur.update((after - before) / (2 * step));
      heroBlur.update((climbed(after) - climbed(before)) / (2 * step));

      if (t < duration) requestAnimationFrame(frame);
      else {
        hero.style.minBlockSize = '100svh';
        siteBlur.update(0);
        heroBlur.update(0);
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

/** Blur for a speed in px/ms: in proportion at first, easing into BLUR_MAX instead of hitting it. */
const blurFor = (speed) => BLUR_MAX * Math.tanh((Math.abs(speed) * BLUR_PER_SPEED) / BLUR_MAX);

const onScreen = (node) => {
  const { top, bottom } = node.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

/**
 * A vertical-only Gaussian blur over `node`: the motion is vertical, so only it smears. `update`
 * sets it from the node's speed and puts it on while the node is on screen. One blur over all the
 * slides, not one per slide, so neighbouring slides smear into each other with no seam between.
 */
function createBlur(id, node) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.classList.add('motion-blur');
  svg.setAttribute('aria-hidden', 'true');
  const filter = document.createElementNS(ns, 'filter');
  filter.id = id;
  filter.setAttribute('x', '0');
  filter.setAttribute('width', '1');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  const gauss = document.createElementNS(ns, 'feGaussianBlur');
  filter.append(gauss);
  svg.append(filter);
  document.body.append(svg);
  let last = -1;
  let height = 0;
  let on = false;
  return {
    update(speed) {
      const deviation = Math.round(blurFor(speed) * 2) / 2;
      if (deviation !== last) gauss.setAttribute('stdDeviation', `0 ${deviation}`);
      last = deviation;
      const next = deviation >= 0.5 && onScreen(node);
      if (next && node.offsetHeight !== height) {
        // The region reaches three deviations of the strongest blur past the node's top and bottom,
        // so the smear is never cut off. The hero grows, so this follows its height.
        height = node.offsetHeight;
        const margin = (3 * BLUR_MAX) / height;
        filter.setAttribute('y', String(-margin));
        filter.setAttribute('height', String(1 + 2 * margin));
      }
      if (next !== on) {
        if (next) node.style.filter = `url(#${id})`;
        else node.style.removeProperty('filter');
        on = next;
      }
    },
    remove() {
      node.style.removeProperty('filter');
      svg.remove();
    },
  };
}
