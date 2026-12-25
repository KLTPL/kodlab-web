// On a phone the Lab plates are a sideways track (site-phone.css). The browser's own fling can carry it past two or
// three plates, and scroll-snap-stop does not hold it everywhere, so the track moves under the finger here instead:
// it follows the drag, and on release it glides to the next plate, the previous one, or back. One plate per swipe.
// The page's own vertical swipes and pinches stay the browser's (touch-action on the track). Two arrows beside the
// heading do the same for whoever cannot swipe; at either end the one that leads nowhere fades.
// Styles: site-phone.css.

import { isSideways } from './motion/touch.js';

/** A release past this share of a plate, or faster than FLICK, moves to the next one. */
const PAST = 0.2;
/** px/ms */
const FLICK = 0.3;
/** Movement under this many px is a tap, not a drag. */
const TAP = 8;
/** ms without movement before release that cancel a flick. */
const STILL = 100;
const GLIDE = 380;

const easeOut = (t) => 1 - (1 - t) ** 3;

export function mountLabSwipe(list) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null;
  let glide = 0;
  let heading = null; // the plate an arrow is taking the track to

  /** Where the track stands when each plate is in place, wherever it flies now (lab-deal.js). */
  function stops() {
    const first = list.firstElementChild.offsetLeft;
    return [...list.children].map((plate) => plate.offsetLeft - first);
  }

  function nearest(at, left) {
    return at.reduce((best, stop, index) => (Math.abs(stop - left) < Math.abs(at[best] - left) ? index : best), 0);
  }

  function settle(left) {
    cancelAnimationFrame(glide);
    const from = list.scrollLeft;
    const done = () => {
      heading = null;
      list.classList.remove('is-swiping');
    };
    if (reduce.matches || from === left) {
      list.scrollLeft = left;
      done();
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / GLIDE, 1);
      list.scrollLeft = from + (left - from) * easeOut(t);
      if (t < 1) glide = requestAnimationFrame(step);
      else done();
    };
    glide = requestAnimationFrame(step);
  }

  function arrow(name, d, direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    button.addEventListener('click', () => {
      const at = stops();
      // From where the track is heading, so a second tap mid-glide moves on to the next plate.
      const from = heading ?? nearest(at, list.scrollLeft);
      const to = Math.max(0, Math.min(at.length - 1, from + direction));
      if (to === from) return;
      heading = to;
      list.classList.add('is-swiping');
      settle(at[to]);
    });
    return button;
  }

  const previous = arrow(list.dataset.previous, 'M20 12H4M11 5l-7 7 7 7', -1);
  const next = arrow(list.dataset.next, 'M4 12h16M13 5l7 7-7 7', 1);
  const nav = document.createElement('div');
  nav.className = 'lab-nav';
  nav.hidden = true; // only the phone's styles show it
  nav.append(previous, next);
  list.closest('section').querySelector('.lab-head').append(nav);

  /** aria-disabled, not disabled: an arrow that reaches the end keeps the keyboard's focus. */
  function mark() {
    const at = stops();
    const index = nearest(at, list.scrollLeft);
    previous.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === at.length - 1));
  }
  previous.setAttribute('aria-disabled', 'true');
  list.addEventListener('scroll', mark, { passive: true });

  // Touch events, not pointer events: Safari on iPhone may cancel the pointer in the middle of a swipe (motion/touch.js).
  list.addEventListener('touchstart', (event) => {
    // A second finger is a pinch, not a swipe.
    if (event.touches.length > 1) {
      release(event);
      return;
    }
    if (getComputedStyle(list).overflowX !== 'auto') return;
    cancelAnimationFrame(glide);
    heading = null;
    const at = stops();
    const [{ clientX: x, clientY: y }] = event.touches;
    drag = { x, y, stops: at, from: nearest(at, list.scrollLeft), hold: null, last: { x, t: event.timeStamp }, speed: 0 };
  }, { passive: true });

  list.addEventListener('touchmove', (event) => {
    if (!drag) return;
    // Something in a plate has the finger (lab-finger.js).
    if (event.defaultPrevented && !drag.hold) {
      release(event);
      return;
    }
    const [{ clientX: x, clientY: y }] = event.touches;
    // The first move says whose the finger is, and it cannot be told twice.
    drag.ours ??= isSideways(x - drag.x, y - drag.y);
    if (!drag.ours) {
      release(event);
      return;
    }
    if (event.cancelable) event.preventDefault();
    if (!drag.hold) {
      if (Math.abs(x - drag.x) < TAP) return;
      // From here on the track is under the finger; it does not catch up on what the finger has done to get here.
      drag.hold = { x, left: list.scrollLeft };
      // Snapping would pull the track back on every step of the drag.
      list.classList.add('is-swiping');
    }
    list.scrollLeft = drag.hold.left + drag.hold.x - x;
    const dt = event.timeStamp - drag.last.t;
    if (dt > 0) drag.speed = (x - drag.last.x) / dt;
    drag.last = { x, t: event.timeStamp };
  }, { passive: false });

  /** The finger is lifted, is not ours or was taken away by the phone: the track goes on to where the swipe was going. */
  function release(event) {
    if (!drag) return;
    const { stops: at, from, hold, speed, x, last } = drag;
    drag = null;
    if (!hold) {
      // A tap or the page's own swipe, but it may have stopped a glide between two plates.
      settle(at[from]);
      return;
    }
    const dx = last.x - x;
    const width = at[1] - at[0] || list.clientWidth;
    // A pause before lifting the finger is not a flick.
    const flick = event.timeStamp - last.t > STILL ? 0 : speed;
    let to = from;
    if (dx < 0 && (-dx > width * PAST || -flick > FLICK)) to = from + 1;
    if (dx > 0 && (dx > width * PAST || flick > FLICK)) to = from - 1;
    settle(at[Math.max(0, Math.min(at.length - 1, to))]);
    // The finger lifting off a link at the end of a drag is not a click on it.
    const swallow = (click) => click.preventDefault();
    list.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => list.removeEventListener('click', swallow, { capture: true }), 300);
  }

  list.addEventListener('touchend', release);
  list.addEventListener('touchcancel', release);
}
