// Phones: an arrow at the hero's foot says there is more below, until the visitor first moves the page; then the button to
// the poster wall comes in (wall.js). It is what the desktop's arrows are (slides.js), for a swipe.
// Only the phone layout shows it (site-phone.css).

import { scroller, whileBuilt } from './motion/live.js';

/** Its fade, in ms (`.slide-hint` in site.css). */
const FADE = 700;

export function mountSwipeHint(intro) {
  whileBuilt((live) => {
    // Built again, or opened on a later slide: the visitor knows the way.
    if (document.documentElement.classList.contains('has-moved') || scroller().scrollTop > 1) return;
    const hint = document.createElement('p');
    hint.className = 'slide-hint is-swipe';
    hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 4v16M5 13l7 7 7-7"/></svg>';
    intro.append(hint);

    const moved = new AbortController();
    const signal = AbortSignal.any([live, moved.signal]);
    // Captured: on a built phone <body> scrolls, and its scroll events do not bubble.
    addEventListener('scroll', () => {
      if (scroller().scrollTop <= 1) return;
      moved.abort();
      hint.classList.add('is-leaving');
      setTimeout(() => hint.remove(), FADE);
    }, { capture: true, passive: true, signal });
    // On the raw page, taken apart again, it has no place.
    live.addEventListener('abort', () => hint.remove(), { once: true });
  });
}
