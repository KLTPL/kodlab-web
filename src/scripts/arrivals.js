// When an entrance plays. Every slide's own motion (the typed greeting, the Oferta drawing, the rows and the plates
// coming in, the reel, the stamp) registers here, so one rule holds for all of them:
// - It starts once it is in front of the visitor: enough of it on screen, and the page about to rest there. A slide
//   that only passes by on a jump, or hangs on the poster wall, keeps waiting on its first frame.
// - It plays once. Seen to its end, it stays as it ended for as long as the page stands: a drawing is not drawn twice,
//   and what the visitor did to a slide is still there when they come back.
// - Left before its end, it goes back to its first frame and waits for the next visit, so no one misses a part.
// Building the page again starts everything over.

import { isBuilt, loop, scroller } from './motion/live.js';

/** Screens per second: faster than this, the page is only passing by. */
const PASSING = 1.2;
/** The page's speed has to stay low for this many frames: a jump is one fast frame between two still ones. */
const QUIET = 2;

const entrances = new Map(); // node -> entrance
let holds = 0;
let quiet = QUIET;
let last = 0;

const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting, intersectionRatio, intersectionRect, rootBounds } of entries) {
    const entrance = entrances.get(target);
    // What is taller than the screen can never show a big share of itself: measure against the screen too.
    entrance.shown = isIntersecting ? Math.max(intersectionRatio, intersectionRect.height / rootBounds.height) : 0;
    if (entrance.shown === 0 && entrance.state === 'playing') wait(entrance);
  }
  check();
  // In small steps: of a slide three screens tall, a screenful is only a third. The margins leave out a slide whose
  // edge only touches the screen's, as the next one's does while the page rests.
}, { threshold: Array.from({ length: 101 }, (_, step) => step / 100), rootMargin: '-1px 0px' });

/** Back to the first frame, waiting. */
function wait(entrance) {
  entrance.run?.abort(new DOMException('Entrance rewound', 'AbortError'));
  entrance.run = null;
  entrance.state = 'waiting';
  entrance.rewind();
}

function start(entrance, order) {
  const run = new AbortController();
  Object.assign(entrance, { run, state: 'playing' });
  Promise.resolve(entrance.play(run.signal, order)).then(() => {
    if (entrance.run !== run) return;
    Object.assign(entrance, { run: null, state: 'seen' });
    run.abort(new DOMException('Entrance over', 'AbortError'));
  }, (error) => {
    if (!run.signal.aborted) throw error;
  });
}

function check() {
  if (!isBuilt() || holds > 0 || quiet < QUIET) return;
  const place = ({ node }) => node.getBoundingClientRect();
  [...entrances.values()].filter(({ state, shown, share }) => state === 'waiting' && shown >= share)
    .sort((a, b) => place(a).top - place(b).top || place(a).left - place(b).left)
    .forEach(start);
}

const watch = loop(null, (dt) => {
  const top = scroller().scrollTop;
  const speed = Math.abs(top - last) / innerHeight / dt;
  last = top;
  if (speed > PASSING) quiet = 0;
  else if (quiet < QUIET) {
    quiet += 1;
    if (quiet === QUIET) check();
  }
  return quiet < QUIET || speed > 0;
});
addEventListener('scroll', watch, { capture: true, passive: true });

/**
 * Registers an entrance on `node`, which arrives once `share` of it is on screen.
 * `play(signal, order)` plays it and resolves at its end; `signal` ends with it, seen through or cut short, and `order`
 * counts the entrances that arrive together, from the top left. `rewind()` puts it on its first frame. `clear()` leaves
 * it as the raw page needs it.
 */
export function entrance(node, { share = 0.6, play, rewind, clear = rewind }) {
  entrances.set(node, { node, share, play, rewind, clear, shown: 0, state: 'off', run: null });
}

/** Whether the entrance on `node` has been seen to its end. */
export const isSeen = (node) => entrances.get(node)?.state === 'seen';

/** Keeps everything that waits waiting, whatever is on screen, until the returned function is called. */
export function hold() {
  holds += 1;
  return () => {
    holds -= 1;
    check();
  };
}

document.addEventListener('kodlab:built', () => {
  last = scroller().scrollTop;
  quiet = QUIET;
  for (const entrance of entrances.values()) {
    wait(entrance);
    // Observed afresh, so the next report counts what is on screen now.
    observer.unobserve(entrance.node);
    observer.observe(entrance.node);
  }
});

document.addEventListener('kodlab:raw', () => {
  observer.disconnect();
  for (const entrance of entrances.values()) {
    entrance.run?.abort(new DOMException('Page taken apart', 'AbortError'));
    Object.assign(entrance, { run: null, state: 'off', shown: 0 });
    entrance.clear();
  }
});
