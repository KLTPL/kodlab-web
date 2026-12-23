// The height a phone shows the page in, for site-phone.css (`--vh`, one hundredth of it). Once the page is built,
// phones scroll <body>, so the address bar never slides away. Chrome's `dvh` then follows the bar, but Firefox on
// Android still measures `dvh` as if the bar were gone, so its slides came out a bar's height taller than the
// screen. The visual viewport is what is actually on screen in both; times its scale, a pinch zoom leaves it alone.

/** Whether the visitor has pinched the page larger: a drag or a wheel then moves the view around in it. */
export const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

function measure() {
  const { height, scale } = visualViewport;
  document.documentElement.style.setProperty('--vh', `${(height * scale) / 100}px`);
}

export function mountScreenHeight() {
  if (!window.visualViewport) return;
  measure();
  // Before fit.js's own resize listener, so the hero's name is refitted to the new height.
  addEventListener('resize', measure);
  visualViewport.addEventListener('resize', measure);
}
