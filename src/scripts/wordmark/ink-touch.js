// The wet name under a press, and on a page that moves (ink.js, gel.js). A fingertip or the mouse's button dents the ink
// where it presses, and a ripple runs through the name as it lifts. A finger that rests there a moment, or sets off
// sideways, drags the ink, and the page keeps still; a swipe up or down is the page's from anywhere. The ink comes after
// the page however it is scrolled. Where a phone says how it is held without asking for permission (Android), the two
// plates part as it leans.

import { clamp, onEnd, scroller, touch } from '../motion/live.js';
import { follow, isSideways } from '../motion/touch.js';

/** A finger that rests this many ms before it moves has come to play. */
const HOLD = 180;
/** How far the plates part in a tilted phone: px per m/s² of gravity, at most, and too little to bother. */
const LEAN = { share: 2.6, most: 11, least: 0.9 };
/** In this many seconds the way the phone is held becomes the usual way, and the plates close. */
const USUAL = 1.4;

/**
 * `at(x, y)` turns a place on screen into one on the name. Returns `carry(dt)`, to be called with each frame, which says
 * whether the name is in view.
 */
export function touchInk(signal, { h1, turned, gel, at, wake, drag, drop }) {
  let page = scroller().scrollTop;
  let from; // where along the name the page is taken

  follow(signal, h1, {
    wants: (dx, dy, ms) => ms > HOLD || isSideways(dx, dy),
    start({ clientX, clientY }) {
      const place = at(clientX, clientY);
      from = place.x;
      gel.press(place.x, place.y);
      wake();
    },
    move({ clientX, clientY }, time) {
      const place = at(clientX, clientY);
      gel.press(place.x, place.y);
      drag(place, time);
    },
    end() {
      gel.lift();
      drop();
      wake();
    },
  });

  // The mouse drags the ink without its button (ink.js); the button presses it. Captured, it lifts wherever it is let go.
  const pressAt = ({ clientX, clientY }) => {
    const place = at(clientX, clientY);
    gel.press(place.x, place.y);
    wake();
  };
  h1.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button || document.documentElement.classList.contains('has-wall')) return;
    h1.setPointerCapture(event.pointerId);
    h1.style.cursor = 'grabbing';
    pressAt(event);
  }, { signal });
  h1.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && h1.hasPointerCapture(event.pointerId)) pressAt(event);
  }, { signal, passive: true });
  h1.addEventListener('lostpointercapture', () => {
    h1.style.cursor = 'grab';
    gel.lift();
    wake();
  }, { signal });
  // A press plays with the name, and does not select it: a hand says so, in place of the text's cursor.
  h1.style.cursor = 'grab';
  onEnd(signal, () => h1.style.removeProperty('cursor'));
  h1.addEventListener('mousedown', (event) => {
    if (event.button) return;
    event.preventDefault();
    getSelection().removeAllRanges();
  }, { signal });
  // The page is taken from where the mouse is.
  addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && inView) from = at(event.clientX, event.clientY).x;
  }, { signal, passive: true });

  // Out of view the ink stands still, and leaves the time to the other slides.
  let inView = true;
  const watch = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    page = scroller().scrollTop;
  });
  watch.observe(h1);
  onEnd(signal, () => watch.disconnect());
  addEventListener('scroll', () => { if (inView) wake(); }, { signal, capture: true, passive: true });

  if (!touch.matches) return carry;

  // An iPhone tells nothing until it is asked for permission, and a question here would spoil the hero.
  let usual = null;
  addEventListener('devicemotion', ({ accelerationIncludingGravity: pull, interval }) => {
    if (pull?.x == null || !inView) return;
    // Which way the ground is, on the screen as it is turned now.
    const [x, y] = [-pull.x, pull.y];
    const down = { 90: [y, -x], 180: [-x, -y], 270: [-y, x] }[screen.orientation?.angle] ?? [x, y];
    usual ??= down;
    const share = Math.min(1, interval / 1000 / USUAL);
    usual = usual.map((value, axis) => value + (down[axis] - value) * share);
    const [lx, ly] = down.map((value, axis) => clamp((value - usual[axis]) * LEAN.share, -LEAN.most, LEAN.most));
    const leans = Math.hypot(lx, ly) > LEAN.least;
    if (!leans) gel.lean(0, 0);
    else if (turned) gel.lean(-ly, lx);
    else gel.lean(lx, ly);
    if (leans) wake();
  }, { signal });

  return carry;

  function carry(dt) {
    if (!inView) return false;
    const top = scroller().scrollTop;
    const speed = (top - page) / dt;
    page = top;
    // Up on screen is along the name where it stands on its side.
    gel.carry(turned ? speed : 0, turned ? 0 : -speed, from);
    return true;
  }
}
