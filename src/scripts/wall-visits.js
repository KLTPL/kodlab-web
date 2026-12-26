// Which slides the visitor has been to, for the poster wall (wall.js), where a dot before a name says "not yet". A slide
// counts once it has filled the screen for a moment: one flown past on a jump, or seen as a poster, does not. Remembered
// with the build (remember.js), so a reload keeps it and a page built from nothing starts over.

import { onEnd, scroller, slides } from './motion/live.js';
import { rememberVisits, rememberedVisits } from './remember.js';

/** How long a slide has to fill the screen, in ms. */
const STAY = 300;
/** How much of the screen it may still leave free, at either end: a glide's last pixels take their time (slides.js). */
const SLACK = 0.1;

/** Watches the page until `signal` ends. Slides go by their order. */
export function watchVisits(signal) {
  const nodes = slides();
  const visited = new Set(rememberedVisits());
  let front = -1; // the slide that fills the screen, if one does
  let timer = 0;
  const visit = (index) => {
    if (visited.has(index)) return;
    visited.add(index);
    rememberVisits([...visited]);
  };
  const look = () => {
    // On the wall the slides are not where they belong.
    const next = document.documentElement.classList.contains('has-wall') ? -1 : nodes.findIndex((node) => {
      const { top, bottom } = node.getBoundingClientRect();
      return top <= innerHeight * SLACK && bottom >= innerHeight * (1 - SLACK);
    });
    if (next === front) return;
    front = next;
    clearTimeout(timer);
    if (front >= 0) timer = setTimeout(visit, STAY, front);
  };
  // Captured: on a phone <body> scrolls, and its scroll events do not bubble. The Lab's track scrolls too, and moves no slide.
  addEventListener('scroll', ({ target }) => {
    if (target === document || target === scroller()) look();
  }, { capture: true, passive: true, signal });
  onEnd(signal, () => clearTimeout(timer));
  look();
  return { visit, has: (index) => visited.has(index) };
}
