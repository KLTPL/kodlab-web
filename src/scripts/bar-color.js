// The bar of a phone's browser takes the colour of the slide on screen (`--field` in src/styles/site-details.css). The raw
// page leaves it as the browser has it.

import { onEnd, slides, whileBuilt } from './motion/live.js';

export function mountBarColor() {
  whileBuilt((live) => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
    // Whatever lies across the middle of the screen.
    const observer = new IntersectionObserver((entries) => {
      const last = entries.findLast(({ isIntersecting }) => isIntersecting);
      if (last) meta.content = getComputedStyle(last.target).getPropertyValue('--field');
    }, { rootMargin: '-50% 0px' });
    for (const part of [...slides(), document.querySelector('.footer')]) observer.observe(part);
    onEnd(live, () => {
      observer.disconnect();
      meta.remove();
    });
  });
}
