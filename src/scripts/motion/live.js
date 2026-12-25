// What the motion of the built page shares: when the page stands built, frame loops that sleep, waits and stories that
// a signal can cut short. Everything here ends with its AbortSignal and leaves nothing behind.

const root = document.documentElement;

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** A mouse and room for the desktop slides. */
export const desktop = matchMedia('(hover: hover) and (pointer: fine) and (width >= 64rem)');
/** Fingers only. */
export const touch = matchMedia('(hover: none)');
/** Phones have a layout of their own (src/styles/site-phone.css). */
export const phone = matchMedia('(width < 36rem)');
export const isBuilt = () => root.classList.contains('is-built') && !root.classList.contains('is-building');
/** Built phones scroll <body>, everything else scrolls the page. */
export const scroller = () => (isBuilt() && phone.matches ? document.body : document.scrollingElement);
export const slides = () => [...document.querySelectorAll('.intro, main > section')];
export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
export const mix = (a, b, t) => a + (b - a) * t;

export function onEnd(signal, callback) {
  if (signal.aborted) callback();
  else signal.addEventListener('abort', callback, { once: true });
}

/** Runs `start(live)` each time the page is built. `live` is a signal that ends when the page is taken apart again. */
export function whileBuilt(start) {
  let current = null;
  const end = () => {
    current?.abort(new DOMException('Page taken apart', 'AbortError'));
    current = null;
  };
  const begin = () => {
    end();
    current = new AbortController();
    start(current.signal);
  };
  document.addEventListener('kodlab:built', begin);
  document.addEventListener('kodlab:raw', end);
  if (isBuilt()) begin();
}

/** A frame loop that sleeps: `step(dt, now)` runs each frame, with dt in seconds, while it returns true. Returns `wake`. */
export function loop(signal, step) {
  let frame = 0;
  let last = 0;
  const tick = (now) => {
    // At most 50 ms: after a stall the motion goes on from where it was instead of jumping.
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    frame = 0;
    if (step(dt, now) && !signal?.aborted) frame = requestAnimationFrame(tick);
  };
  if (signal) onEnd(signal, () => cancelAnimationFrame(frame));
  return function wake() {
    if (frame || signal?.aborted) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
}

/** Resolves after `ms`, or rejects with the signal's reason. */
export function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(resolve, ms);
    onEnd(signal, () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

/** Calls `step(t)` each frame with t going from 0 to 1 over `ms`. Resolves at 1, or rejects with the signal's reason. */
export function tween(ms, step, signal) {
  return new Promise((resolve, reject) => {
    onEnd(signal, () => reject(signal.reason));
    let time = 0;
    loop(signal, (dt) => {
      time += dt * 1000;
      step(Math.min(1, time / ms));
      if (time < ms) return true;
      resolve();
      return false;
    })();
  });
}

/** Plays a Web Animation that a signal cancels. Resolves when it ends, rejects with the signal's reason. */
export function play(node, keyframes, options, signal) {
  if (signal.aborted) return Promise.reject(signal.reason);
  const animation = node.animate(keyframes, options);
  onEnd(signal, () => animation.cancel());
  return animation.finished.catch((error) => { throw signal.aborted ? signal.reason : error; });
}

/** Runs an async story that a signal may cut short. Only that ending is no error. */
export function story(signal, run) {
  return run().catch((error) => {
    if (!signal.aborted) throw error;
  });
}

/** Adds a decorative element (hidden from screen readers) for as long as the signal lasts. */
export function add(signal, parent, tag, className = '') {
  const node = tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(tag);
  if (className) node.setAttribute('class', className);
  node.setAttribute('aria-hidden', 'true');
  parent.append(node);
  onEnd(signal, () => node.remove());
  return node;
}
