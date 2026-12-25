// Whose a finger is: the page's, which it scrolls, or something's on the page. `touch-action` says it in CSS, but Safari on
// iPhone can still turn a drag that set off sideways into a scroll (pan-y), and cancels the pointer half way. What it does
// obey is the first touchmove: with that one prevented, the page stays still until the finger is lifted.

/** Whether a finger that has moved by (dx, dy) goes sideways. */
export const isSideways = (dx, dy) => Math.abs(dx) > Math.abs(dy);

/** Keeps the page still under a finger that starts on `node`. A second finger is a pinch, and the browser's. */
export function keepStill(signal, node) {
  node.addEventListener('touchmove', (event) => {
    if (event.touches.length === 1 && event.cancelable) event.preventDefault();
  }, { signal, passive: false });
}

/**
 * Follows a finger that starts on `node`. `start(touch)` comes with the touch, `end(ours, lifted)` when it is `lifted`, or
 * else taken away or joined by a second one, which is a pinch. Its first move says whose it is: the page's, unless
 * `wants(dx, dy, ms)`, given the way it has gone and the ms since the touch; then `move(touch, time)` follows it, and the
 * page keeps still.
 */
export function follow(signal, node, { wants, start, move, end }) {
  let finger = null;
  const on = (type, listener, passive = true) => node.addEventListener(type, listener, { signal, passive });
  const done = (lifted) => {
    if (!finger) return;
    const { ours } = finger;
    finger = null;
    end(ours, lifted);
  };
  on('touchstart', (event) => {
    done(false);
    if (event.touches.length > 1) return;
    const [touch] = event.targetTouches;
    finger = { x: touch.clientX, y: touch.clientY, time: event.timeStamp, ours: null };
    start(touch);
  });
  on('touchmove', (event) => {
    if (!finger) return;
    const [touch] = event.targetTouches;
    finger.ours ??= event.touches.length === 1 && wants(touch.clientX - finger.x, touch.clientY - finger.y, event.timeStamp - finger.time);
    if (!finger.ours) {
      done(false);
      return;
    }
    if (event.cancelable) event.preventDefault();
    move(touch, event.timeStamp);
  }, false);
  on('touchend', () => done(true));
  on('touchcancel', () => done(false));
}
