// Keeps the view's place across a reload of the built page (remember.js): the slide at the top of the screen and how
// far into it. The browser's own scroll restoration is off. It would come too late: the page is still raw when it
// runs, and Firefox replays it as a smooth scroll from the top, after the page shows, which the slides
// (slides.js) cut short halfway. Instead build.js puts the view back in one jump, before the page shows.
// A phone keeps its place when it is turned as well. Upright, <body> scrolls; on its side, the page does, and each
// would start from wherever it was left.

import { onEnd, whileBuilt } from './motion/live.js';
import { rememberPlace, rememberedPlace } from './remember.js';

const root = document.documentElement;
const parts = () => [...document.querySelectorAll('.intro, main > section, .footer')];

/** Built phones scroll <body> (site-phone.css); everything else scrolls the page. */
const scroller = () => (getComputedStyle(document.body).overflowY === 'visible' ? document.scrollingElement : document.body);

function goTo(part, offset = 0) {
  const box = scroller();
  box.scrollTo({ top: box.scrollTop + part.getBoundingClientRect().top + offset, behavior: 'instant' });
}

function keepWhenTurned(live) {
  let box = scroller();
  let front = null;
  // Whatever lies across the middle of the screen.
  const observer = new IntersectionObserver((entries) => {
    const last = entries.findLast(({ isIntersecting }) => isIntersecting);
    if (last && scroller() === box) front = last.target;
  }, { rootMargin: '-50% 0px' });
  for (const part of parts()) observer.observe(part);
  addEventListener('resize', () => {
    if (scroller() === box) return;
    box = scroller();
    if (front) goTo(front);
  }, { signal: live });
  onEnd(live, () => observer.disconnect());
}

export function mountPlace() {
  history.scrollRestoration = 'manual';
  whileBuilt(keepWhenTurned);
  addEventListener('pagehide', () => {
    if (!root.classList.contains('is-built')) return;
    const list = parts();
    // The last part whose top has reached the top of the screen; a tall slide may be scrolled into.
    const part = Math.max(0, list.findLastIndex((node) => node.getBoundingClientRect().top <= 1));
    rememberPlace({ part, offset: Math.round(-list[part].getBoundingClientRect().top) });
  });
}

/** Puts the view back where it was, in one jump. Without a remembered place it stays at the top. */
export function returnToPlace() {
  const place = rememberedPlace();
  const part = place && parts()[place.part];
  if (part) goTo(part, place.offset);
}
