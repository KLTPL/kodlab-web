// Desktop slides: on the built page, a wheel gesture, an arrow key or a page key moves exactly one
// slide, and the page glides there on a spring. The input is only the trigger; the motion is always
// the same, so the view never rests between two slides. The footer is the exception: it is shorter
// than the screen, so its stop is the end of the page. A slide taller than the screen gets a stop
// for its foot as well.
// Touch screens, small windows and reduced motion keep the browser's own scrolling (with the CSS
// snap points in site.css).
// While the slides are on, a hint at the hero's foot says so, until the visitor first moves a slide; then the way to the
// poster wall takes its place (wall.js).

import { sweepTo } from './jump.js';
import { isZoomed } from './screen-height.js';
import { createScrollSpring, maxScroll, pageTop } from './scroll-spring.js';

/** Where the slides are, and the poster wall. The navigation's section links go there too (site.css). */
export const DESKTOP = '(hover: hover) and (pointer: fine) and (width >= 64rem) and (height >= 36rem)';
/** A wheel stream with no event for this long has ended; the next event starts a new gesture. */
const GESTURE_GAP = 200;
/** Trackpads send small deltas: wait for this much travel before a gesture counts. */
const THRESHOLD = 24;
/** A tall slide's extra stops overlap by the rest of the screen, so no line is skipped. */
const TALL_STEP = 0.85;

const spring = createScrollSpring(0.65);
/** Resolves once the slide on its way has arrived. */
export const atRest = () => (spring.moving ? spring.to(spring.target) : Promise.resolve());

export function mountSlides() {
  const root = document.documentElement;
  const parts = [...document.querySelectorAll('.intro, main > section, .footer')];
  const desktop = matchMedia(DESKTOP);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let built = false;
  let on = false;
  const gesture = { last: 0, travel: 0, used: false };
  let place = null; // the slide the view rests on or is on its way to, and how far down it that is (1: its whole height)
  let hint = null;
  let hinted = false;

  function showHint() {
    // A page reloaded on a later slide: the visitor knows the way.
    if (scrollY > 1) moved();
    if (hinted || hint) return;
    hint = document.createElement('p');
    hint.className = 'slide-hint';
    // The arrows already do what they always do; the hint only tells sighted visitors how far they go.
    hint.setAttribute('aria-hidden', 'true');
    // An arrow up and an arrow down, drawn in a 24 unit box.
    hint.innerHTML = ['M12 20V4M5 11l7-7 7 7', 'M12 4v16M5 13l7 7 7-7']
      .map((d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`).join('');
    document.querySelector('.intro').append(hint);
  }

  function moved() {
    hinted = true;
    root.classList.add('has-moved');
    if (!hint) return;
    const leaving = hint;
    hint = null;
    leaving.classList.add('is-leaving');
    // Once it has faded (0.6 s in site.css).
    setTimeout(() => leaving.remove(), 700);
  }

  /** Every place the view can rest, top to bottom, in page coordinates. */
  function stops() {
    const end = maxScroll();
    const list = [];
    for (const part of parts) {
      if (part.classList.contains('footer')) {
        list.push(end);
        continue;
      }
      const top = pageTop(part);
      const foot = top + part.offsetHeight - innerHeight;
      list.push(top);
      for (let y = top + innerHeight * TALL_STEP; y < foot; y += innerHeight * TALL_STEP) list.push(y);
      if (foot > top + 1) list.push(foot);
    }
    return [...new Set(list.map((y) => Math.round(Math.min(Math.max(0, y), end))))].sort((a, b) => a - b);
  }

  function nearest(list, y) {
    return list.reduce((best, stop, index) => (Math.abs(stop - y) < Math.abs(list[best] - y) ? index : best), 0);
  }

  function remember(y) {
    const part = parts.findLast((node) => pageTop(node) <= y + 2) ?? parts[0];
    place = { part, share: (y - pageTop(part)) / part.offsetHeight };
  }

  function go(direction) {
    const list = stops();
    // From where the page is heading, so a second press mid-glide moves on to the next slide.
    const from = nearest(list, spring.target);
    const index = direction === 'first' ? 0
      : direction === 'last' ? list.length - 1
        : Math.min(list.length - 1, Math.max(0, from + direction));
    if (index !== from) moved();
    remember(list[index]);
    if (reduced.matches) scrollTo({ top: list[index], behavior: 'instant' });
    else if (typeof direction === 'string') {
      // From one end to the other is a jump, not a step.
      spring.stop();
      sweepTo(list[index]);
    } else spring.to(list[index]);
  }

  function onWheel(event) {
    // Zoomed in, the wheel looks around the slide.
    if (!on || isZoomed() || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 40 : 1);
    if (event.timeStamp - gesture.last > GESTURE_GAP) {
      gesture.travel = 0;
      gesture.used = false;
    }
    gesture.last = event.timeStamp;
    // One move per gesture: a trackpad's momentum keeps sending events long after the swipe.
    if (gesture.used) return;
    gesture.travel += delta;
    if (Math.abs(gesture.travel) < THRESHOLD) return;
    gesture.used = true;
    go(Math.sign(gesture.travel));
  }

  const KEYS = {
    ArrowDown: 1, PageDown: 1, ' ': 1,
    ArrowUp: -1, PageUp: -1,
    ArrowRight: 1, ArrowLeft: -1, // as in a presentation
    Home: 'first', End: 'last',
  };

  function onKey(event) {
    if (!on || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    let direction = KEYS[event.key];
    if (direction === undefined) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    // Shift with a sideways arrow selects text.
    if (event.shiftKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    // Space presses a focused button; Shift+Space goes back, as in the browser.
    if (event.key === ' ') {
      if (event.target.closest?.('button, summary')) return;
      if (event.shiftKey) direction = -1;
    }
    event.preventDefault();
    if (event.repeat && spring.moving) return;
    go(direction);
  }

  // A scroll the controller did not make (the scrollbar, find in page, a link to a section) settles
  // on the nearest stop, unless that would hide what has keyboard focus. Focus the visitor cannot
  // see (the hero's wordmark, focused when the build ends, once scrolled past) does not count.
  function onScrollEnd() {
    if (!on || spring.moving) return;
    if (scrollY > 1) moved();
    remember(scrollY);
    const list = stops();
    const stop = list[nearest(list, scrollY)];
    if (Math.abs(stop - scrollY) < 2) return;
    const focus = document.activeElement;
    if (focus?.matches(':focus-visible')) {
      const { top, bottom } = focus.getBoundingClientRect();
      const shift = stop - scrollY;
      const seen = top >= 0 && bottom <= innerHeight;
      if (seen && (top - shift < 0 || bottom - shift > innerHeight)) return;
    }
    go(0);
  }

  // The keyboard's focus moves on to another slide, and the page with it, to the nearest stop that shows all of what has
  // focus. Left to the browser's own scroll, a glide still on its way would take the page back.
  function onFocus({ target }) {
    if (!on || isZoomed() || root.classList.contains('has-wall') || !target.matches(':focus-visible')) return;
    const { top, bottom } = target.getBoundingClientRect();
    const list = stops().filter((y) => top + scrollY >= y && bottom + scrollY <= y + innerHeight);
    if (!list.length) return;
    const stop = list[nearest(list, spring.target)];
    if (Math.abs(stop - spring.target) < 2) return;
    moved();
    remember(stop);
    if (reduced.matches) scrollTo({ top: stop, behavior: 'instant' });
    else spring.to(stop);
  }

  function onResize() {
    // On the poster wall the slides are not where they belong; the wall closes itself (wall.js).
    if (!on || root.classList.contains('has-wall')) return;
    spring.stop();
    // The slides have other heights now: stay on the slide, not on the pixel.
    const { part, share } = place;
    const list = stops();
    scrollTo({ top: list[nearest(list, pageTop(part) + share * part.offsetHeight)], behavior: 'instant' });
  }

  function update() {
    const next = built && desktop.matches;
    if (next === on) return;
    on = next;
    root.classList.toggle('has-slides', on);
    if (on) {
      showHint();
      remember(scrollY);
    } else {
      spring.stop();
      // At once, not with the fade: on the raw page, taken apart again, it has no place.
      hint?.remove();
      hint = null;
    }
  }

  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('scrollend', onScrollEnd);
  addEventListener('focusin', onFocus);
  addEventListener('resize', onResize);
  desktop.addEventListener('change', update);
  document.addEventListener('kodlab:built', () => { built = true; update(); });
  document.addEventListener('kodlab:raw', () => { built = false; update(); });
}
