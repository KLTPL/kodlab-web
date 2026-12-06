// Entries come into focus as they scroll in, after 2020.works' catalogue: each waits faded,
// blurred and a little low until enough of it is on screen, then settles over most of a second.
// Timed, not tied to the scroll position, so a fast scroll or a snap still shows the whole move.
// Entries that arrive together follow each other by a beat. Leaving through the bottom edge
// (scrolling back up) resets an entry, so it plays again on the way down.
// Without JavaScript, or with reduced motion, entries are simply shown. Styles: site-work.css.

const STAGGER_MS = 120;
// An entry starts once this share of it is on screen. A share of the entry, not a band of the
// screen: the last row of a list can end flush with the bottom of the page and must still play.
const SHOWN = 0.4;

export function mountReveal(selector) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver((entries) => {
    const arriving = entries
      .filter((entry) => entry.intersectionRatio >= SHOWN && !entry.target.classList.contains('is-seen'))
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    arriving.forEach((entry, index) => {
      entry.target.style.transitionDelay = `${index * STAGGER_MS}ms`;
      entry.target.classList.add('is-seen');
    });
    for (const entry of entries) {
      const below = entry.boundingClientRect.top >= entry.rootBounds.bottom;
      if (!entry.isIntersecting && below) {
        entry.target.style.transitionDelay = '0ms';
        entry.target.classList.remove('is-seen');
      }
    }
  }, { threshold: [0, SHOWN] });

  const nodes = [...document.querySelectorAll(selector)];
  for (const node of nodes) {
    node.classList.add('reveal');
    observer.observe(node);
  }

  // The build prints the page as a plain list, so every entry is seen on the way. Once the design is on,
  // entries that left sideways (the Lab plates on a phone, src/styles/site-phone.css) never cross the
  // bottom edge to reset: start them all over, and let the observer show the ones on screen again.
  document.addEventListener('kodlab:built', () => {
    for (const node of nodes) {
      observer.unobserve(node);
      node.style.transitionDelay = '0ms';
      node.classList.remove('is-seen');
      observer.observe(node);
    }
  });
}
