// The poster wall's camera (wall.js). The posters hang still in their places and only the camera moves, between one
// poster at full size and the whole wall. It runs on springs, but the way is worked out ahead and handed to the browser
// as keyframes: its compositor then moves the finished pictures by itself, and nothing is painted on the way. A new
// target mid-flight goes on from where the camera is, at the speed it has.

import { mix } from './motion/live.js';
import { Spring } from './motion/spring.js';

const FRAME = 1 / 60;
/** How close to its target the zoom counts as there: about a pixel at the screen's edge. */
const THERE = 0.0008;

export function createCamera() {
  const zoom = new Spring({ response: 0.75, damping: 1 }); // 0 before a poster, 1 before the wall
  // The point of the wall that fills the screen at zoom 0.
  const [x, y] = [new Spring({ response: 0.45, damping: 1 }), new Spring({ response: 0.45, damping: 1 })];
  const springs = [zoom, x, y];
  let wall = { scale: 1, x: 0, y: 0 }; // how the whole wall fits the screen

  /** The view at one moment: a wall point p is on screen at s * p + (tx, ty). */
  function view() {
    // The scale runs on its logarithm, so stepping back feels as steady as walking up; the rest is what keeps one
    // point of the picture still while it changes.
    const s = Math.exp(zoom.value * Math.log(wall.scale));
    const near = wall.scale === 1 ? 1 : (s - wall.scale) / (1 - wall.scale);
    return { z: zoom.value, s, tx: mix(wall.x, -x.value, near), ty: mix(wall.y, -y.value, near) };
  }

  return {
    view,
    set wall(fit) { wall = fit; },
    get zoom() { return zoom.value; },
    /** Puts the camera before a point of the wall, at full size. */
    stand(point) {
      zoom.jump(0);
      x.jump(point.x);
      y.jump(point.y);
    },
    back() { zoom.target = 1; },
    approach(point) {
      // Before the whole wall the point makes no difference yet: aim at once.
      if (zoom.value > 1 - THERE) {
        x.jump(point.x);
        y.jump(point.y);
      }
      [x.target, y.target, zoom.target] = [point.x, point.y, 0];
    },
    /** Straight to where it is going. */
    arrive() {
      for (const spring of springs) spring.jump(spring.target);
    },
    /** Moves on by `seconds`. */
    advance(seconds) {
      for (const spring of springs) spring.step(seconds);
    },
    /** Every frame from here to the target, the last one exactly there. The camera itself stays where it is. */
    flight() {
      const from = springs.map(({ value, velocity }) => [value, velocity]);
      const frames = [view()];
      do {
        for (const spring of springs) spring.step(FRAME);
        frames.push(view());
      } while (!(Math.abs(zoom.value - zoom.target) < THERE && Math.abs(zoom.velocity) < 0.05) && frames.length < 240);
      const target = springs.map((spring) => spring.target);
      for (const [index, spring] of springs.entries()) spring.value = target[index];
      frames[frames.length - 1] = view();
      for (const [index, spring] of springs.entries()) [spring.value, spring.velocity] = from[index];
      return { frames, duration: (frames.length - 1) * FRAME * 1000 };
    },
  };
}
