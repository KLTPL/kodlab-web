// How the wet ink of the hero's name moves (ink.js draws it), in the name's own px: x along the line, y down. Three motions
// add up to one field of offsets on a coarse grid:
// - drag: small springs, tied to their neighbours, that a hand takes along (the pointer, or a finger);
// - touch: the ink gives way around a fingertip that presses it, and a ripple runs through the name as it lifts;
// - slosh: the page carries the name off, and its ink comes after.
// Apart from them the two plates of the ink part a little, each its own way, when the phone leans.

import { clamp } from '../motion/live.js';
import { Spring } from '../motion/spring.js';

export const [COLUMNS, ROWS] = [112, 40];
/** The ink's spring back, its thickness, and how much a cell takes its neighbours along. */
const GEL = { pull: 46, drag: 5.2, spread: 900 };
const REACH = 0.26; // of the name's height
const GRIP = 0.62; // how much of the hand's speed the ink takes on
/** Under a fingertip: how far the ink gives way, and how far around, in name heights. */
const DENT = { depth: 0.13, reach: 0.3 };
/** The ripple: how high, how wide and how fast, in name heights (a second), and the seconds a finger's takes to calm down. */
const RIPPLE = { height: 0.085, width: 0.24, speed: 3.4, calm: 0.42 };
/** The slosh: its spring and thickness, how much of the page's speed reaches it, at most (px), and how it spreads (px/s). */
const SLOSH = { pull: 70, drag: 7.5, share: 0.11, most: 240, speed: 3200 };

export function makeGel({ width, height }, tall) {
  // Each cell: how far the ink is from home (dx, dy), how fast it moves, and what the picture is to show.
  const home = new Float32Array(COLUMNS * ROWS * 2);
  const speed = new Float32Array(COLUMNS * ROWS * 2);
  const field = new Float32Array(COLUMNS * ROWS * 2);
  const cell = { width: width / (COLUMNS - 1), height: height / (ROWS - 1) };
  let hand = null; // { x, y, vx, vy } while it drags
  const dent = { x: 0, y: 0, depth: new Spring({ response: 0.16 }) };
  let ripples = []; // { x, y, age, height }
  const across = Math.hypot(width, height) + 3 * RIPPLE.width * tall; // by then a ripple has left the name
  // The slosh, a column at a time: offset, speed, and the page's speed as it reaches it (x, y).
  const slosh = Array.from({ length: COLUMNS }, () => ({ at: [0, 0], speed: [0, 0] }));
  let carried = [{ time: 0, v: [0, 0] }]; // the page's speed lately, newest last
  let source = 0; // the x the page is taken by
  const part = [0, 0].map(() => new Spring({ response: 0.5, damping: 0.6 }));
  let clock = 0;

  /** The springs of the drag, `dt` seconds on. Returns how far from rest they are at most. */
  function drag(dt) {
    const reach = tall * REACH;
    const [sx, sy] = [GEL.spread / cell.width ** 2, GEL.spread / cell.height ** 2];
    const h = dt / 2;
    let most = 0;
    for (let pass = 0; pass < 2; pass += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        for (let column = 0; column < COLUMNS; column += 1) {
          const i = 2 * (row * COLUMNS + column);
          const [l, r] = [column ? i - 2 : i, column < COLUMNS - 1 ? i + 2 : i];
          const [u, d] = [row ? i - 2 * COLUMNS : i, row < ROWS - 1 ? i + 2 * COLUMNS : i];
          let grip = 0;
          if (hand) {
            const [x, y] = [column * cell.width - hand.x, row * cell.height - hand.y];
            grip = Math.exp(-(x * x + y * y) / (2 * reach * reach * 0.3));
          }
          for (let axis = 0; axis < 2; axis += 1) {
            const [now, own] = [home[i + axis], speed[i + axis]];
            const pull = (home[l + axis] + home[r + axis] - 2 * now) * sx * 9 + (home[u + axis] + home[d + axis] - 2 * now) * sy * 9;
            let next = own + (pull - GEL.pull * now - GEL.drag * own) * h;
            if (hand) next += ((axis ? hand.vy : hand.vx) * GRIP - next) * grip * Math.min(1, h * 26);
            speed[i + axis] = clamp(next, -2600, 2600);
          }
        }
      }
      for (let i = 0; i < home.length; i += 1) {
        home[i] += speed[i] * h;
        most = Math.max(most, Math.abs(home[i]), Math.abs(speed[i]) * 0.02);
      }
    }
    return most;
  }

  /** The page's speed `ago` seconds ago. */
  function pace(ago) {
    for (let i = carried.length - 1; i >= 0; i -= 1) if (carried[i].time <= clock - ago) return carried[i].v;
    return carried[0].v;
  }

  /** The ink left behind by the page, `dt` seconds on, the further from where the page is taken the later. */
  function wash(dt) {
    let most = 0;
    for (const [column, { at, speed: own }] of slosh.entries()) {
      const v = pace(Math.abs(column * cell.width - source) / SLOSH.speed);
      // Not all of the name is as wet: its parts drift apart a little, and meet again.
      const pull = SLOSH.pull * (1 + 0.22 * Math.sin(column * 0.23));
      for (let axis = 0; axis < 2; axis += 1) {
        own[axis] += (-pull * at[axis] - SLOSH.drag * (own[axis] - v[axis])) * dt;
        at[axis] += (own[axis] - v[axis]) * dt;
        most = Math.max(most, Math.abs(at[axis]), Math.abs(own[axis] - v[axis]) * 0.03);
      }
    }
    const old = clock - width / SLOSH.speed;
    while (carried.length > 1 && carried[1].time < old) carried.shift();
    return most;
  }

  /** Adds the three motions up. */
  function gather() {
    const wide = DENT.reach * tall;
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        const i = 2 * (row * COLUMNS + column);
        const [x, y] = [column * cell.width, row * cell.height];
        let [dx, dy] = [home[i] + slosh[column].at[0], home[i + 1] + slosh[column].at[1]];
        if (dent.depth.value) {
          const [ox, oy] = [x - dent.x, y - dent.y];
          const away = Math.hypot(ox, oy) / wide;
          const give = (dent.depth.value * DENT.depth * tall * Math.exp(1 - away)) / wide;
          dx += ox * give;
          dy += oy * give;
        }
        for (const { x: rx, y: ry, age, height: high, calm } of ripples) {
          const [ox, oy] = [x - rx, y - ry];
          const away = Math.hypot(ox, oy) || 1;
          const s = (away - age * RIPPLE.speed * tall) / (RIPPLE.width * tall);
          if (Math.abs(s) > 3) continue;
          const wave = (-2.33 * s * Math.exp(-s * s) * high * RIPPLE.height * tall * Math.exp(-age / calm)) / Math.sqrt(1 + away / tall);
          dx += (ox / away) * wave;
          dy += (oy / away) * wave;
        }
        field[i] = dx;
        field[i + 1] = dy;
      }
    }
  }

  /** A ripple runs out of (x, y), at most 1 high. It takes `calm` seconds to calm down. */
  function ripple(x, y, high, calm = RIPPLE.calm) {
    ripples = [...ripples.slice(-3), { x, y, age: 0, height: Math.min(1, high), calm }];
  }

  return {
    field,
    /** The hand that drags, or null. */
    set hand(next) { hand = next; },
    get hand() { return hand; },
    /** A fingertip presses at (x, y), or moves on there. */
    press(x, y) {
      Object.assign(dent, { x, y });
      Object.assign(dent.depth, { target: 1, response: 0.16, damping: 1 });
    },
    /** It lifts: the dent closes and a ripple runs out of it. */
    lift() {
      if (!dent.depth.target) return;
      Object.assign(dent.depth, { target: 0, response: 0.42, damping: 0.42 });
      ripple(dent.x, dent.y, 0.45 + 0.55 * dent.depth.value);
    },
    ripple,
    /** The page carries the name at (vx, vy) px a second, taken by x = `from`. */
    carry(vx, vy, from = source) {
      source = from;
      const all = Math.hypot(vx, vy) * SLOSH.share;
      const held = all ? (Math.tanh(all / SLOSH.most) * SLOSH.most * SLOSH.share) / all : 0;
      carried.push({ time: clock, v: [vx * held, vy * held] });
    },
    /** The phone leans: how far the plates come to lie apart, in px. */
    lean(x, y) { [part[0].target, part[1].target] = [x, y]; },
    get part() { return part.map(({ value }) => value); },
    /** Moves the ink on by `dt` seconds. Returns how far from rest it is at most; at rest it is put exactly home. */
    flow(dt) {
      clock += dt;
      const pressed = dent.depth.step(dt);
      for (const wave of ripples) wave.age += dt;
      ripples = ripples.filter(({ age, calm }) => age < 5 * calm && age * RIPPLE.speed * tall < across);
      const parted = Math.max(...part.map((spring) => Math.max(Math.abs(spring.step(dt)), Math.abs(spring.target))));
      // A press or a scroll that has only begun has hardly moved the ink yet, and still must not be taken for rest.
      const begun = Math.max(dent.depth.target, Math.hypot(...carried.at(-1).v) * 0.03);
      const most = Math.max(drag(dt), wash(dt), begun, Math.abs(pressed) * 10, ripples.length ? 1 : 0, parted);
      gather();
      return most;
    },
    settle() {
      for (const list of [home, speed, field]) list.fill(0);
      for (const { at, speed: own } of slosh) { at.fill(0); own.fill(0); }
      for (const spring of [dent.depth, ...part]) spring.jump(0);
      carried = [{ time: clock, v: [0, 0] }];
    },
  };
}
