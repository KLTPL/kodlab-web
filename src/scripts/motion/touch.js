// Whose a finger is: the page's, which it scrolls, or something's on the page. `touch-action` says it in CSS, but Safari on
// iPhone can still turn a drag that set off sideways into a scroll (pan-y), and cancels the pointer half way. What it does
// obey is the first touchmove: with that one prevented, the page stays still until the finger is lifted.

/** Whether a finger that has moved by (dx, dy) goes sideways. */
export const isSideways = (dx, dy) => Math.abs(dx) > Math.abs(dy);

/**
 * Keeps the page still under a finger that starts on `node`. With `sideways`, only if it sets off that way: up or down, it
 * still turns the slide. A second finger is a pinch, and the browser's.
 */
export function keepStill(signal, node, { sideways = false } = {}) {
  let start = null; // where the finger was put down, until its first move
  let ours = false;
  node.addEventListener('touchstart', ({ touches }) => {
    start = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
    ours = false;
  }, { signal, passive: true });
  node.addEventListener('touchmove', (event) => {
    const [{ clientX, clientY }] = event.touches;
    if (start) ours = !sideways || isSideways(clientX - start.x, clientY - start.y);
    start = null;
    if (ours && event.cancelable) event.preventDefault();
  }, { signal, passive: false });
}
