// How the plane says that it is there to be thrown, once it has folded itself: it draws back like a runner on the blocks, its
// wings shake, it darts ahead and is held back. A few times over, until the visitor comes to it: the first time they may
// still be reading, or be on another slide.

import { onEnd, tween, wait } from '../motion/live.js';

const TIMES = 3;
/** ms before the first time, and between two. */
const [FIRST, BETWEEN] = [500, 4200];
/** How hard it is drawn back, for how many ms before its wings shake, and for how many they do. */
const [HARD, DRAWN, SHAKES] = [0.95, 750, 520];

/** Whether the slide is in front of the visitor, and not a poster on the wall. */
const inFront = (section) => !document.documentElement.classList.contains('has-wall')
  && Math.abs(section.getBoundingClientRect().top) < innerHeight * 0.1;

/** `body` is the plane's (body.js), `drawBack(strength, response)` draws it back by itself. */
export async function invite(signal, section, { x, y, roll }, drawBack) {
  const held = (damping, response) => [x, y].forEach((spring) => Object.assign(spring, { damping, response }));
  // Cut short, it is steady at once: the hand that takes it then holds it its own way.
  onEnd(signal, () => held(1, 0.4));
  let pause = FIRST;
  for (let times = 0; times < TIMES;) {
    await wait(pause, signal);
    pause = BETWEEN;
    if (!inFront(section)) continue;
    times += 1;
    drawBack(HARD, 0.5);
    await wait(DRAWN, signal);
    let last = 0;
    await tween(SHAKES, (t) => {
      roll.velocity += 50 * Math.sin(40 * t) * t * (t - last);
      last = t;
    }, signal);
    held(0.32, 0.34);
    drawBack(0, 0.1);
    roll.velocity += 7;
    await wait(1100, signal);
    held(1, 0.4);
  }
}
