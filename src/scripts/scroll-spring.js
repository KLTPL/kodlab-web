// Moves the page's scroll position on a critically damped spring: it starts from wherever the page
// is, never overshoots, and a new target set mid-flight bends the motion instead of restarting it,
// because the spring keeps its velocity. Used by the build's camera and by the desktop slides.

/**
 * @param {number} response Seconds the spring takes to settle, roughly (Apple's "response").
 */
export function createScrollSpring(response) {
  // Damping ratio 1: stiffness from the response, damping at the critical value.
  const stiffness = (2 * Math.PI / response) ** 2;
  const damping = 2 * Math.sqrt(stiffness);
  let position = 0;
  let velocity = 0;
  let target = 0;
  let frame = 0;
  let last = 0;
  let settle = () => {};
  let settled = Promise.resolve();

  function tick(now) {
    // Capped so a frame dropped to a busy main thread does not make the spring jump.
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    velocity += (-stiffness * (position - target) - damping * velocity) * dt;
    position += velocity * dt;
    const done = Math.abs(position - target) < 0.5 && Math.abs(velocity) < 20;
    if (done) position = target;
    scrollTo({ top: position, behavior: 'instant' });
    if (done) {
      frame = 0;
      settle();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  return {
    /** Where the page is heading: the target while moving, the current position at rest. */
    get target() {
      return frame ? target : scrollY;
    },
    get moving() {
      return frame !== 0;
    },
    /** Sets a new target. The promise resolves once the page rests, on this target or a later one. */
    to(y) {
      target = Math.round(y);
      if (!frame) {
        position = scrollY;
        velocity = 0;
        last = performance.now();
        settled = new Promise((resolve) => { settle = resolve; });
        frame = requestAnimationFrame(tick);
      }
      return settled;
    },
    /** Stops where the page is now. */
    stop() {
      if (!frame) return;
      cancelAnimationFrame(frame);
      frame = 0;
      settle();
    },
  };
}

/** The page's scroll range, for clamping targets. */
export const maxScroll = () => document.documentElement.scrollHeight - innerHeight;

/** An element's top edge in page coordinates. */
export const pageTop = (node) => node.getBoundingClientRect().top + scrollY;
