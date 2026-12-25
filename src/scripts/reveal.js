// Entries come into focus as the visitor comes to them, after 2020.works' catalogue: each waits faded, blurred and a
// little low until enough of it is on screen, then settles over most of a second. Timed, not tied to the scroll
// position, so a fast scroll or a snap still shows the whole move. Entries that arrive together follow each other by a
// beat. When they play, and that they play once: arrivals.js.
// Without JavaScript, or with reduced motion, entries are simply shown. Styles: site-work.css.

import { entrance } from './arrivals.js';
import { calm, wait } from './motion/live.js';

const STAGGER_MS = 120;
/** How long an entry takes to settle (site-work.css). */
const SETTLE_MS = 900;
// An entry starts once this share of it is on screen. A share of the entry, not a band of the
// screen: the last row of a list can end flush with the bottom of the page and must still play.
const SHOWN = 0.4;

export function mountReveal(selector) {
  if (calm.matches) return;
  for (const node of document.querySelectorAll(selector)) {
    node.classList.add('reveal');
    entrance(node, {
      share: SHOWN,
      play(signal, order) {
        const delay = order * STAGGER_MS;
        node.style.transitionDelay = `${delay}ms`;
        node.classList.add('is-seen');
        return wait(delay + SETTLE_MS, signal);
      },
      rewind() {
        node.style.transitionDelay = '0ms';
        node.classList.remove('is-seen');
      },
    });
  }
}
