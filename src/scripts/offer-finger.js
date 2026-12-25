// The Oferta pencil under a finger (offer-pencil.js). It stands at the end of a line that stops short, and taps on the
// paper twice once it has drawn the slide: it is waiting for someone. A finger that takes it carries that line on, holding
// it wherever it has touched it. For a moment after that the whole slide is paper: the pencil comes to where the finger
// draws.
//
// The same finger may want the next slide, and that comes first. Up or down is the page's from anywhere, however slow,
// and sends the pencil home; only a finger that sets off sideways draws, or one that has the pencil itself and does not
// swipe. Whatever turns out to have been a swipe leaves no line behind.

import { isSeen } from './arrivals.js';
import { topOf } from './jump.js';
import { calm, clamp, phone, scroller, slides, story, touch, wait } from './motion/live.js';
import { follow, isSideways } from './motion/touch.js';

/** For this many ms after a stroke the visitor is still drawing; then the pencil goes back to its line. */
const BUSY = 1500;
/** A swipe: how fast it sets off and still goes when the finger is lifted, in px per ms, where a line has slowed down by
    then (over the last so many ms), and how far and how straight it goes at least. */
const SWIPE = { sets: 0.7, ends: 0.55, lately: 70, far: 70, straight: 2.6 };
/** A finger that moves less than this many px has tapped. */
const TAP = 7;
/** The pencil's own two taps come this many ms after the drawing, and after each other. */
const KNOCKS = [420, 330];
/** The pencil at size 1: how long it is and half as wide, held at 35 degrees, and how far beside it a finger still has it. */
const BODY = { long: 134, half: 14, along: [0.57, -0.82], slack: 16 };

const between = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function withFinger(live, section, pencil) {
  const [art, heading] = [section.querySelector('.offer-art'), section.querySelector('h2')];
  let finger = null;

  const place = ({ clientX, clientY }) => {
    const box = section.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };

  function isOnPencil({ x, y }) {
    const { x: tx, y: ty, scale } = pencil.tip;
    const [ax, ay] = BODY.along;
    const [along, across] = [(x - tx) * ax + (y - ty) * ay, (x - tx) * ay - (y - ty) * ax];
    return along > -BODY.slack && along < BODY.long * scale + BODY.slack && Math.abs(across) < BODY.half * scale + BODY.slack;
  }
  /** On a phone the blank row the pencil stands in, over the heading, is there for it. */
  const isInRow = ({ y }) => phone.matches && y > art.offsetTop && y < heading.offsetTop;

  section.addEventListener('kodlab:drawn', () => {
    if (!touch.matches || calm.matches) return;
    story(live, async () => {
      for (const ms of KNOCKS) {
        await wait(ms, live);
        pencil.knock();
      }
    });
  }, { signal: live });

  follow(live, section, {
    /** The pencil lifts as the finger comes down, whatever it wants. */
    start(event) {
      finger = null;
      if (!touch.matches || calm.matches || !isSeen(section)) return;
      const from = place(event);
      const { isOut: busy, tip } = pencil;
      const holds = isOnPencil(from);
      finger = { from, busy, trail: [], length: 0, wanted: busy || holds || isInRow(from), holds, button: event.target.closest('button') };
      // Taken from its line by its body, it draws where its tip is; after that, where the finger is.
      finger.grip = holds && !busy ? { x: tip.x - from.x, y: tip.y - from.y } : { x: 0, y: 0 };
      if (!busy) pencil.come(tip, BUSY, finger.wanted);
    },
    wants(x, y, ms) {
      if (!finger?.wanted) return false;
      return isSideways(x, y) || (finger.holds && Math.hypot(x, y) / Math.max(ms, 1) < SWIPE.sets);
    },
    move(event, time) {
      const { from, trail } = finger;
      const at = place(event);
      while (trail.length > 1 && time - trail[1].time > SWIPE.lately) trail.shift();
      finger.length += between(at, trail.at(-1)?.at ?? from);
      trail.push({ at, time });
      if (!finger.draws) {
        finger.draws = true;
        pencil.press(tipFor(from));
        pencil.come(tipFor(at), BUSY);
      } else pencil.move(tipFor(at));
      pencil.draw(tipFor(at));
    },
    end(ours, lifted) {
      if (!finger) return;
      const { from, wanted, draws, length } = finger;
      if (ours === false || !wanted) pencil.leave();
      else if (!lifted) {
        // A second finger makes it a pinch, and a line that has only just begun was a part of that.
        pencil.release(length > SWIPE.far);
      } else if (!draws || length < TAP) {
        pencil.release(false);
        // A browser takes a touch near a button for one on it, so only a tap is the button's: a drag from there draws.
        if (!finger.button) tap(from);
      } else {
        const swiped = isSwipe();
        pencil.release(!swiped);
        if (swiped) turn(finger.trail.at(-1).at.y < from.y);
      }
    },
  });

  /** Where the tip goes for a finger at `at`: never off the slide. */
  function tipFor({ x, y }) {
    const { grip } = finger;
    return { x: clamp(x + grip.x, 2, section.offsetWidth - 2), y: clamp(y + grip.y, 2, section.offsetHeight - 2) };
  }

  /** A tap calls the pencil, or picks it up; while the visitor is drawing it is a dot, as on an i. */
  function tap(at) {
    if (finger.busy || !finger.holds) pencil.come(tipFor(at), BUSY);
    if (!finger.busy) return;
    pencil.press(at);
    pencil.draw({ x: at.x + 2.5, y: at.y + 0.5 });
    pencil.release();
  }

  /** One way up or down, straight and quick to the end: that was for the page, not on it. */
  function isSwipe() {
    const { from, trail, length } = finger;
    const last = trail.at(-1).at;
    const far = between(last, from);
    return far > SWIPE.far && Math.abs(last.y - from.y) > SWIPE.straight * Math.abs(last.x - from.x) && far > 0.8 * length
      && between(trail[0].at, last) / (performance.now() - trail[0].time) > SWIPE.ends;
  }
  function turn(up) {
    const all = slides();
    scroller().scrollTo({ top: topOf(all[all.indexOf(section) + (up ? 1 : -1)]), behavior: 'smooth' });
  }
}
