// Build, part 1: the rest of the page prints out as plain HTML. A print head moves down the page at
// an even pace; each line appears as the head reaches it, wiped in from the left, and the view
// follows the head down to the footer.

import { ms, until } from './effects.js';
import { maxScroll, pageTop } from './scroll-spring.js';

/** The lines that print one by one: leaf blocks, and table cells (rows cannot be clipped). */
const LINES = 'h2, h3, p, dt, dd, caption, th, td, li:not(:has(> h3))';
const DURATION = 1100;
const LINE = 260;
/** Where the head sits on screen once the view starts to follow it, from the top. */
const HEAD_AT = 0.8;

/**
 * Shows `site` and prints it. Resolves once the last line is in and the view rests at the bottom.
 * Returns the line animations through `animations`, so a skip can cancel them.
 */
export async function print(site, camera, signal, animations) {
  site.removeAttribute('hidden');
  const lines = [...site.querySelectorAll(LINES)].filter((node) => node.getClientRects().length);
  const tops = lines.map(pageTop);
  const first = Math.min(...tops);
  const span = Math.max(1, Math.max(...tops) - first);

  lines.forEach((node, index) => {
    const delay = ((tops[index] - first) / span) * DURATION;
    animations.push(node.animate(
      [{ clipPath: 'inset(0 100% 0 0)', opacity: 0.3 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }],
      { duration: ms(LINE), delay: ms(delay), easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'backwards' },
    ));
  });

  // The Lab entries' text prints line by line, but their list markers belong to no line: each entry shows with its first.
  for (const entry of site.querySelectorAll('li:has(> h3)')) {
    const delay = ((pageTop(entry) - first) / span) * DURATION;
    animations.push(entry.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms(LINE), delay: ms(delay), fill: 'backwards' }));
  }

  // The view follows the head: the spring is re-aimed every frame, so it trails smoothly behind.
  const start = performance.now();
  await until(new Promise((resolve) => {
    const follow = (now) => {
      if (signal.aborted) return resolve();
      const progress = Math.min(1, (now - start) / ms(DURATION));
      const head = first + progress * span;
      camera.to(Math.max(0, Math.min(maxScroll(), head - innerHeight * HEAD_AT)));
      if (progress < 1) requestAnimationFrame(follow);
      else resolve();
    };
    requestAnimationFrame(follow);
  }), signal);
  // The last lines finish while the view comes to rest; the next step starts a glide of its own.
  await until(Promise.all([
    Promise.race([camera.to(maxScroll()), new Promise((resolve) => setTimeout(resolve, ms(250)))]),
    ...animations.map((animation) => animation.finished),
  ]), signal);
}
