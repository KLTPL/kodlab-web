// The stamp's shape: a long base with rounded edges, the rubber under it and a turned handle on top. Its own axes: x along
// the base, y up the handle from the middle of the rubber's face, z across the base. Sizes are in px of a stamp whose
// handle is 162 px tall; the scene scales it to the word.

/** The handle's outline: how far from its axis, and how high. */
const OUTLINE = [[30, 46], [31.5, 50], [29, 54], [20, 58], [14.5, 66], [13, 82], [15.5, 101], [24, 123], [32.5, 146], [35.5, 165], [33, 183], [24.5, 197], [13, 205.5], [0, 208]];
const RUBBER = 7;
const BODY = 46;
const AROUND = 40;
const STEPS = 4; // between two points of the outline

/** What a point is made of, for the shader. */
const [LACQUER, SOFT] = [0, 1];

/** A curve through the points a, b, c, d, from b (t = 0) to c (t = 1), and its direction there. */
function through([a, b, c, d], t) {
  const at = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const way = 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);
  return [at, way];
}

/** Vertices (position, normal, material) and triangles of a stamp whose base is `length` by `depth`. */
export function buildStamp(length, depth) {
  const points = [];
  const index = [];

  // The handle, turned on a lathe.
  const rings = [];
  for (let i = 0; i < OUTLINE.length - 1; i += 1) {
    const near = [OUTLINE[Math.max(0, i - 1)], OUTLINE[i], OUTLINE[i + 1], OUTLINE[Math.min(OUTLINE.length - 1, i + 2)]];
    for (let s = 0; s < STEPS + (i === OUTLINE.length - 2 ? 1 : 0); s += 1) {
      const [[r, dr], [y, dy]] = [0, 1].map((axis) => through(near.map((point) => point[axis]), s / STEPS));
      const size = Math.hypot(dr, dy) || 1;
      rings.push({ r: Math.max(0, r), y, out: dy / size, up: -dr / size });
    }
  }
  for (const [i, { r, y, out, up }] of rings.entries()) {
    for (let a = 0; a <= AROUND; a += 1) {
      const angle = (a / AROUND) * 2 * Math.PI;
      points.push(r * Math.cos(angle), y, r * Math.sin(angle), out * Math.cos(angle), up, out * Math.sin(angle), LACQUER);
      if (i === rings.length - 1 || a === AROUND) continue;
      const at = i * (AROUND + 1) + a;
      index.push(at, at + 1, at + AROUND + 1, at + 1, at + AROUND + 2, at + AROUND + 1);
    }
  }

  /** A box between two heights, its edges rounded by `round`. */
  function box(from, to, w, d, round, material) {
    const half = [w / 2, (to - from) / 2, d / 2];
    const middle = [0, (from + to) / 2, 0];
    const steps = (h) => [-h, -h + round * 0.3, -h + round, h - round, h - round * 0.3, h];
    for (const axis of [0, 1, 2]) for (const side of [-1, 1]) {
      const [u, v] = [0, 1, 2].filter((other) => other !== axis);
      const start = points.length / 7;
      for (const [i, s] of steps(half[u]).entries()) for (const [j, t] of steps(half[v]).entries()) {
        const q = [];
        q[axis] = side * half[axis];
        q[u] = s;
        q[v] = t;
        const inner = q.map((value, k) => Math.max(-half[k] + round, Math.min(half[k] - round, value)));
        const away = q.map((value, k) => value - inner[k]);
        const size = Math.hypot(...away);
        const normal = away.map((value) => value / size);
        points.push(...inner.map((value, k) => middle[k] + value + round * normal[k]), ...normal, material);
        if (i === 5 || j === 5) continue;
        const at = start + i * 6 + j;
        index.push(at, at + 1, at + 6, at + 1, at + 7, at + 6);
      }
    }
  }
  box(RUBBER, BODY, length, depth, 6, LACQUER);
  box(0, RUBBER + 1, length - 10, depth - 10, 2, SOFT);

  return { points: new Float32Array(points), index: new Uint16Array(index) };
}
