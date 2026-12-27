// How the plane is held, turned and folded: a spring for each thing about it that can change, so that a hand, a flight and
// the plane itself take over from each other at any moment without a jump.

import { clamp } from '../motion/live.js';
import { Spring } from '../motion/spring.js';

/** The folds, both corners, both corners again, the middle and the wings: how far, and when each begins, in seconds. */
const FOLDS = [[3.05, 0.55], [2.98, 0.89], [1.5, 1.22], [1.47, 1.39]];
const FOLD = 0.42;
/** It leans towards the visitor, who sees its wings. */
const LEAN = 0.85;
const TURN = 2 * Math.PI;

export function makeBody() {
  const [x, y] = [new Spring(), new Spring()];
  const climb = new Spring({ response: 0.2 }); // its nose, up from level
  const yaw = new Spring({ response: 0.5, damping: 0.9 });
  const roll = new Spring({ response: 0.4, damping: 0.9 });
  const off = new Spring({ response: 0.5 }); // off the slide, in its own widths
  const far = new Spring({ response: 0.5 }); // 0 near the visitor, 1 as small as it flies
  const air = new Spring({ response: 0.7 }); // 0 a sheet held up to the visitor, 1 a plane in the air
  const [moves, turns] = [[x, y, climb], [yaw, roll, off, far, air]];
  const folds = [0, 0, 0, 0];

  return {
    x, y, climb, roll, off, far, air,
    side: -1, // the way it faces: 1 right, -1 left
    /** Steps its springs, or in a flight, which says where it is itself, only those that turn it. */
    step(dt, flying) {
      for (const spring of flying ? turns : [...moves, ...turns]) spring.step(dt);
    },
    resting: () => [...moves, ...turns].every((spring) => spring.resting()),
    /** At once as it is about to be. */
    settle() {
      for (const spring of [...moves, ...turns]) spring.jump(spring.target);
    },
    /** Folds it as far as it is `seconds` in; the sheet turns into the pose of a plane with the last fold. True at the end. */
    fold(seconds) {
      FOLDS.forEach(([angle, from], index) => {
        const t = clamp((seconds - from) / FOLD, 0, 1);
        folds[index] = angle * t * t * (3 - 2 * t);
      });
      const [, last] = FOLDS.at(-1);
      air.target = seconds > last - 0.04 ? 1 : 0;
      return seconds > last + FOLD && air.resting(0.02);
    },
    face(way) {
      this.side = way;
      yaw.target = way > 0 ? 0 : Math.PI;
      roll.target = -LEAN * way;
    },
    /** Turns its nose to (dx, dy), the short way round. */
    point(dx, dy) {
      const angle = Math.atan2(-dy, this.side * dx);
      climb.target = angle + Math.round((climb.value - angle) / TURN) * TURN;
    },
    /** How far its nose is off a heading, at most half a turn. */
    swing(heading) {
      const angle = climb.value - heading;
      return angle - Math.round(angle / TURN) * TURN;
    },
    /** As the scene draws it, `size` px wide. */
    pose: (size) => ({
      x: x.value, y: y.value, off: off.value * size, size, folds,
      climb: climb.value, yaw: yaw.value, roll: roll.value, air: air.value,
    }),
  };
}
