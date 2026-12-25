// How a paper plane flies: it always wants the speed at which its wings just carry it. Thrown slower it dives and picks
// itself up, in waves; thrown faster it climbs, over its back too, in loops. A flight is worked out in one go, before the
// plane is let go, so the line that shows the flight and the flight itself are the same.

/** In spans (the plane's width as it flies) and seconds: the speed it glides at, gravity, and how far it glides for each span
    it drops. */
const GLIDE = 2.6;
const GRAVITY = 6.5;
const RATIO = 12;
/** The hardest throw, in glide speeds. */
const HARDEST = 4;
/** Points per second, and the steps it takes to get from one to the next: a loop is tight. */
const RATE = 120;
const STEPS = 3;
const LONGEST = 9;
/** It is shown faster than it flies, the slow parts most: so many spans per second at its glide speed, and how much of a
    change of speed is left. */
const PACE = 5;
const CONTRAST = 0.55;
/** The hand's push gathers speed as this power of time, over so many points. */
const [PUSH, PUSHED] = [1.5, 12];
/** How far past the slide's edge it is out of sight, and how far above it may climb and still come back, in spans. */
const OUT = 1.1;
const ABOVE = 3;
const TURN = 2 * Math.PI;

/**
 * The flight of a plane at (x, y) that a hand pushes `lead` px towards `way` (a unit vector) and lets go, as hard as
 * `strength` (0 to 1), over a slide of `wide` × `tall` px; `side` is the way it faces, 1 right or -1 left. It is out once it
 * has left the slide by a side or the bottom. Its points say when it is where, which way it heads (`climb`, up from level,
 * counted on through a loop) and how far it has come.
 */
export function plan({ x, y, way, strength, side, lead }, { span, wide, tall }) {
  const lift = GRAVITY / (GLIDE * GLIDE * span);
  const drag = lift / RATIO;
  const dt = 1 / RATE / STEPS;
  const speed = strength * HARDEST * GLIDE * span;
  let [vx, vy] = [way.x * speed, way.y * speed];
  const heading = (last) => {
    const climb = Math.atan2(-vy, side * vx);
    return climb + Math.round((last - climb) / TURN) * TURN;
  };
  const shown = (v) => PACE * span * (v / (GLIDE * span)) ** CONTRAST;
  const start = heading(0);
  let climb = start;
  const pushed = (PUSH * lead) / shown(speed);
  const points = Array.from({ length: PUSHED }, (_, index) => {
    const far = lead * (index / PUSHED) ** PUSH;
    return { at: (pushed * index) / PUSHED, x: x + way.x * far, y: y + way.y * far, climb, far };
  });
  x += way.x * lead;
  y += way.y * lead;
  let [at, far] = [pushed, lead];
  for (let tick = 0; tick <= LONGEST * RATE; tick += 1) {
    points.push({ at, x, y, climb, far });
    if (x < -OUT * span || x > wide + OUT * span || y > tall + OUT * span || y < -ABOVE * span) break;
    for (let step = 0; step < STEPS; step += 1) {
      const v = Math.hypot(vx, vy);
      // The wings push towards the plane's back, the air against its way.
      const [ax, ay] = [side * vy * lift * v - drag * v * vx, GRAVITY * span - side * vx * lift * v - drag * v * vy];
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;
      const now = Math.hypot(vx, vy);
      far += now * dt;
      at += (now * dt) / shown(now);
    }
    climb = heading(climb);
  }
  return { points, side, loops: Math.floor((climb - start) / TURN + 0.15) };
}

/** How good a flight was, 0 to 5: out at once, a short way, across the slide, then one, two and three loops. */
export function rate({ points, loops }, { span }) {
  if (loops > 0) return Math.min(5, 2 + loops);
  const far = points.at(-1).far - points[PUSHED].far;
  return far > 6 * span ? 2 : far > 2.5 * span ? 1 : 0;
}

/** The point of a flight `time` seconds in, looked for from `from` on, and where to look from next. */
export function along(points, time, from = 0) {
  let index = from;
  while (index < points.length - 2 && points[index + 1].at < time) index += 1;
  const [a, b] = [points[index], points[index + 1]];
  const t = Math.min(1, (time - a.at) / (b.at - a.at));
  const mixed = {};
  for (const key of ['x', 'y', 'climb', 'far']) mixed[key] = a[key] + (b[key] - a[key]) * t;
  return { ...mixed, index };
}
