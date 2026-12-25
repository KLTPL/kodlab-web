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
