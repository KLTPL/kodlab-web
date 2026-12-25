// The visitor's hand on the plane. Pulled back like a slingshot, the plane is thrown the other way, as hard as it was pulled.
// Let go in the middle of a swing ahead, as one throws a real one, it goes with the hand, as hard as the hand was fast. A
// click, from the pointer or the keyboard, leaves the throw to the plane. A finger on it does not scroll the page, whichever
// way it pulls; only a long swipe up, further than any pull needs to go, turns the slide.

import { clamp } from '../motion/live.js';
import { keepStill } from '../motion/touch.js';

/** Movement under this many px is a click. */
const CLICK = 6;
/** The least pull that throws: closer to where it took the plane, the hand has thought better of it. */
const LEAST = 0.14;
/** The speed of a swing, in spans per second: the least for a hand that has pulled the plane back (it may only shake as it lets
    go), the least for one that has not, and the speed that throws as hard as it gets. */
const [SURE, GENTLE, HARDEST] = [4, 1.5, 15];
/** It is measured over the last so many ms. */
const LATELY = 80;
/** The least share of a swing's speed that goes ahead: what goes up, down or back is a pull. */
const AHEAD = 0.3;
/** The swipe up that turns the slide: how far, in screen heights, or in ways to the top edge where that is nearer, and how
    fast it still goes when it ends, in px per second. */
const TURN = { far: 0.3, near: 0.75, fast: 200 };

/**
 * `take()` is called on a press and returns where the plane is. `hold(x, y)` puts it where the hand has it. `letGo(aim)`
 * says how it was thrown: `way`, a unit vector, and `strength`, 0 to 1; null if it was not. `click()` comes after a press
 * that did not move, or from the keyboard, and `turn()` after a long swipe up. `reach()` is the longest pull in px, `span()` the plane's width as it flies and
 * `side()` the way it faces, 1 right or -1 left.
 */
export function makeHand(signal, grip, { take, hold, letGo, click, turn, reach, span, side }) {
  let hand = null;
  let moved = false;
  const on = (type, listener) => grip.addEventListener(type, listener, { signal });
  const mine = (event) => event.pointerId === hand?.from.pointerId;
  keepStill(signal, grip);

  on('pointerdown', (event) => {
    if (event.button !== 0 || hand) return;
    grip.setPointerCapture(event.pointerId);
    moved = false;
    hand = { from: event, at: take(), pull: null, trail: [event] };
  });

  on('pointermove', (event) => {
    if (!mine(event)) return;
    const [dx, dy] = [event.clientX - hand.from.clientX, event.clientY - hand.from.clientY];
    const length = Math.hypot(dx, dy);
    moved ||= length > CLICK;
    if (!moved || !length) return;
    // On a busy computer the events are far apart: one before this one is always kept, to tell the speed from.
    const lately = hand.trail.filter(({ timeStamp }) => event.timeStamp - timeStamp < LATELY);
    hand.trail = [...(lately.length ? lately : hand.trail.slice(-1)), event];
    // With the hand as far as it can be pulled, then less and less.
    const most = reach();
    const held = length < most ? length : most + (0.4 * most * (length - most)) / (length + 0.2 * most);
    hand.pull = { way: { x: -dx / length, y: -dy / length }, strength: Math.min(1, length / most) };
    hold(hand.at.x + (dx / length) * held, hand.at.y + (dy / length) * held);
  });

  /** How fast the hand goes at `time`, in px per second. */
  function pace({ trail }, time) {
    const [first, last] = [trail[0], trail.at(-1)];
    const seconds = Math.max(16, time - first.timeStamp) / 1000;
    return [(last.clientX - first.clientX) / seconds, (last.clientY - first.clientY) / seconds];
  }

  /** The throw of a hand that lets go at `time` while it swings the plane ahead. Null where it does not. */
  function swing({ from, trail }, time) {
    const [vx, vy] = pace({ trail }, time);
    const speed = Math.hypot(vx, vy);
    const back = (trail.at(-1).clientX - from.clientX) * side() < 0;
    if (speed < (back ? SURE : GENTLE) * span() || vx * side() < AHEAD * speed) return null;
    return { way: { x: vx / speed, y: vy / speed }, strength: clamp(speed / (HARDEST * span()), 0.3, 1) };
  }

  /** Whether a finger that is lifted at `time` has swiped up all the way. */
  function swiped({ from, trail }, time) {
    const last = trail.at(-1);
    const up = from.clientY - last.clientY;
    const far = Math.min(TURN.far * innerHeight, TURN.near * from.clientY);
    return from.pointerType !== 'mouse' && up > far && up > 2 * Math.abs(last.clientX - from.clientX)
      && -pace({ trail }, time)[1] > TURN.fast;
  }

  const pulled = ({ pull }) => (pull?.strength > LEAST ? pull : null);

  on('pointerup', (event) => {
    if (!mine(event)) return;
    const turns = swiped(hand, event.timeStamp);
    const aim = moved && !turns ? swing(hand, event.timeStamp) ?? pulled(hand) : null;
    hand = null;
    letGo(aim);
    if (turns) turn();
  });
  on('pointercancel', (event) => {
    if (!mine(event)) return;
    hand = null;
    letGo(null);
  });
  on('click', (event) => { if (!moved || event.detail === 0) click(); });

  const swings = () => moved && swing(hand, performance.now()) !== null;
  return {
    swings,
    /** The throw that the pull stands for now, or null. */
    aim: () => (swings() ? null : pulled(hand)),
    drop() { hand = null; },
  };
}
