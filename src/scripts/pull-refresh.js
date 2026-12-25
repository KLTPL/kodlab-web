// Pull to refresh on built phones. Once the page is built, phones scroll <body> instead of the page
// (site-phone.css), so the browser no longer offers its own pull to refresh: it only watches the page's scrolling.
// This puts it back: a finger dragging down from the top of the hero pulls a round badge down with it, its arrow
// drawing round as it comes; past the threshold the arrow turns red, and letting go there reloads the page. Let go
// short of it and the badge slides back. The badge is decorative (aria-hidden); the browser's reload stays the
// accessible way to refresh. Styles: site-pull-refresh.css.

import { isZoomed } from './screen-height.js';

const PHONE = '(width < 36rem)';
const MAX = 120; // px the badge travels at most
const THRESHOLD = 72; // px of travel that reloads
const DAMPING = 0.5; // the badge moves half as far as the finger, so the pull feels heavy

const SVG = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path class="pull-refresh-arc" d="M20 12A8 8 0 1 1 12 4" pathLength="1" />
  <path class="pull-refresh-head" d="M8 1.5 12 4 8 6.5" />
</svg>`;

export function mountPullRefresh() {
  const root = document.documentElement;
  const phone = matchMedia(PHONE);
  const badge = document.createElement('div');
  badge.className = 'pull-refresh';
  badge.hidden = true; // the raw page must not show it: only the built phone styles do (display: grid)
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = SVG;
  document.body.append(badge);

  let start = null; // { x, y } of the touch that may become a pull
  let pulling = false;
  let travel = 0;

  function render() {
    const progress = Math.min(travel / THRESHOLD, 1);
    badge.style.setProperty('--travel', `${travel}px`);
    badge.style.setProperty('--progress', progress);
    badge.classList.toggle('is-armed', travel >= THRESHOLD);
  }

  function reset() {
    start = null;
    pulling = false;
    travel = 0;
    badge.classList.remove('is-pulling');
    render();
  }

  document.body.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1 || !phone.matches || !root.classList.contains('is-built')) return;
    // Zoomed in, a drag down looks around the page; it must not reload it.
    if (document.body.scrollTop > 0 || isZoomed()) return;
    const [touch] = event.touches;
    start = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });

  document.body.addEventListener('touchmove', (event) => {
    if (!start) return;
    const [touch] = event.touches;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (!pulling) {
      // A swipe up, sideways (the Lab track) or begun once the page has moved is not a pull, nor is a finger that
      // something on the hero has taken (the wet name).
      if (dy <= 0 || Math.abs(dx) > dy || document.body.scrollTop > 0 || event.defaultPrevented) {
        start = null;
        return;
      }
      pulling = true;
      badge.classList.add('is-pulling');
    }
    // The rest of the gesture is the pull's: Firefox would otherwise scroll the page down as the finger goes back up.
    if (event.cancelable) event.preventDefault();
    travel = Math.min(Math.max(dy, 0) * DAMPING, MAX);
    render();
  }, { passive: false });

  document.body.addEventListener('touchend', () => {
    if (!pulling) {
      start = null;
      return;
    }
    if (travel >= THRESHOLD) {
      badge.classList.remove('is-pulling');
      badge.classList.add('is-refreshing');
      travel = THRESHOLD;
      render();
      location.reload();
      return;
    }
    reset();
  });

  document.body.addEventListener('touchcancel', reset);
}
