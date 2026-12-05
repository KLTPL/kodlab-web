// Curves for motion the build drives frame by frame (src/scripts/stroke.js).

/** Solves a monotone function `f` on [0, 1] for `y` by bisection. */
function solve(f, y) {
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step += 1) {
    const mid = (low + high) / 2;
    if (f(mid) < y) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

const bezier = (a, b, t) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;

/** CSS cubic-bezier(x1, y1, x2, y2) as an easing function of progress. */
export function cubicBezier(x1, y1, x2, y2) {
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : bezier(y1, y2, solve((t) => bezier(x1, x2, t), x)));
}
