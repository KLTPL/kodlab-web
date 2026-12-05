// Animation helpers for the build. Durations go through ms(), and the CSS ones through --ts, so
// PACE sets the whole build's speed and ?speed= can slow it down to look at a step. Every wait can
// be cut short by the skip signal.

/** The build plays this many times faster than the durations written in the code. */
const PACE = 1.4;
const speed = PACE * (Number(new URLSearchParams(location.search).get('speed')) || 1);
document.documentElement.style.setProperty('--ts', String(1 / speed));

export const ms = (duration) => duration / speed;

/** Resolves with the promise, or rejects as soon as the signal aborts. */
export function until(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    promise.then(resolve, reject);
  });
}

export function wait(duration, signal) {
  return until(new Promise((resolve) => setTimeout(resolve, ms(duration))), signal);
}

function play(target, keyframes, { duration, delay = 0, ...options }) {
  return target.animate(keyframes, { ...options, duration: ms(duration), delay: ms(delay) });
}

/**
 * A ring inside the button spins up: it starts as a dot, accelerates, and grows into a closed
 * circle. Resolves when the circle closes.
 */
export function windUp(button, duration) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('ring');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('aria-hidden', 'true');
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '20');
  circle.setAttribute('cy', '20');
  circle.setAttribute('r', '15');
  circle.setAttribute('pathLength', '100');
  svg.append(circle);
  button.append(svg);

  const accelerate = 'cubic-bezier(0.55, 0, 0.85, 0.35)';
  play(svg, [{ rotate: '-90deg' }, { rotate: '630deg' }], { duration, easing: accelerate, fill: 'forwards' });
  return play(circle, [{ strokeDasharray: '1 100' }, { strokeDasharray: '100 0' }],
    { duration, easing: accelerate, fill: 'forwards' }).finished;
}

/** The closed button lets go: it swells and fades as a ripple carries on from its centre. */
export function release(button) {
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  play(button, [{ scale: 1, opacity: 1 }, { scale: 1.5, opacity: 0 }],
    { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' });

  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.setProperty('--x', `${x}px`);
  ripple.style.setProperty('--y', `${y}px`);
  document.body.append(ripple);
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const animation = play(ripple, [
    { '--r': `${width / 2}px`, opacity: 1 },
    { '--r': `${radius}px`, opacity: 0 },
  ], { duration: 1100, easing: 'cubic-bezier(0.15, 0.6, 0.35, 1)' });
  const remove = () => ripple.remove();
  animation.finished.then(remove, remove);
}

let current = null;

/** Skips the view transition that is running, if any; its DOM update still applies. */
export const skipMorph = () => current?.skipTransition();

/**
 * Applies `update` inside a view transition, so every named element morphs from its old state to
 * its new one. Without view transition support the update simply applies.
 */
export async function morph(update, signal) {
  if (!document.startViewTransition) {
    update();
    return;
  }
  const transition = document.startViewTransition(update);
  current = transition;
  // `ready` rejects whenever the animation is skipped (Esc, a hidden tab); the update still runs.
  // A failing update also rejects `finished`, which is awaited below, so nothing is lost here.
  transition.ready.catch((error) => {
    if (!['AbortError', 'InvalidStateError'].includes(error.name)) throw error;
  });
  try {
    await until(transition.finished, signal);
  } finally {
    if (current === transition) current = null;
  }
}
