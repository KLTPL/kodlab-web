// The Lab's drawings under a finger (lab-toys.js): it does what the mouse does on desktop. What is loose in a drawing
// (toy.reach) goes with the finger that takes it, and neither the page nor the track of plates moves; everywhere else a
// swipe is theirs. As nothing hovers here, the toy starts by itself once the drawing has told its story, with whatever can
// be taken in view, and a hand shows how to play (lab-hand.js).

import { showHand } from './lab-hand.js';
import { calm, story, touch, wait } from './motion/live.js';
import { follow, isSideways } from './motion/touch.js';

/** A finger that rests this many ms before it moves has come to play, even if it then goes sideways. */
const HOLD = 140;
/** How far beside a thing a finger still has it, in px. */
const SLACK = 22;
/** ms between the end of the story and the hand. */
const PAUSE = 700;

/**
 * `plate` is lab.js's; `by` tells the toy who plays. `at(event)` is a place in the drawing, `ready()` whether the drawing is
 * the visitor's yet, `start()` resolves to the toy, and `playing()` is the toy if it has started.
 */
export function withFinger({ box, model: { svg } }, { by, at, ready, start, playing }) {
  let hand = null;
  let finger = null; // what it has got: { reach, from, holds }
  let answered = false; // the last touch has had its answer: the click the browser may make of it is no tap

  const come = (event) => {
    by.finger = true;
    by.slack = SLACK / svg.getScreenCTM().a;
    return at(event);
  };
  function take(point) {
    finger.holds = true;
    playing().down(point);
  }
  function touched() {
    hand?.go();
    hand = null;
  }

  follow(undefined, box, { // for as long as the page is there
    start(event) {
      answered = false;
      const toy = ready() && playing();
      if (!toy) return;
      const from = come(event);
      finger = { reach: toy.reach(from), from, at: from, holds: false };
      if (!finger.reach) {
        hand?.nudge();
        return;
      }
      touched();
      // What is loose lifts as the finger comes down.
      if (finger.reach === 'hold') take(from);
    },
    wants(dx, dy, ms) {
      if (!finger) return false;
      return finger.holds || (finger.reach === 'surface' && (ms > HOLD || !isSideways(dx, dy)));
    },
    move(event) {
      if (!finger.holds) take(finger.from);
      finger.at = come(event);
      playing()?.move(finger.at);
    },
    end() {
      if (!finger) return;
      const { holds, at: last } = finger;
      finger = null;
      if (!holds) return;
      answered = true;
      playing()?.up(last);
    },
  });

  // Back in view, the hand is still waiting.
  new IntersectionObserver(([{ isIntersecting }]) => { if (isIntersecting) hand?.nudge(); }, { threshold: 0.8 }).observe(box);

  return {
    /** A tap, reported as a click. */
    tap(event) {
      if (answered) return;
      const point = come(event);
      // Beside everything: the hand has shown again where to go.
      const toy = playing();
      if (toy && !toy.reach(point)) return;
      touched();
      start().then((toy) => {
        toy?.down(point);
        toy?.up(point);
      });
    },
    /** The drawing has told its story: the toy starts, and the hand shows what to do. `signal` ends as the drawing is put back. */
    invite(signal) {
      if (!touch.matches || calm.matches || playing()) return;
      story(signal, async () => {
        await wait(PAUSE, signal);
        const toy = !playing() && await start();
        if (toy && !signal.aborted) hand = showHand(svg, toy, by, signal);
      });
    },
    end() {
      hand = null;
      finger = null;
    },
  };
}
