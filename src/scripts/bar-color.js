// The bar of a phone's browser takes the colour of the slide on screen (`--field` in src/styles/site-details.css). The raw
// page leaves it as the browser has it, and on the poster wall it is the wall's (wall.js).

import { onEnd, slides, whileBuilt } from './motion/live.js';

const WALL = '#dedede';

export function mountBarColor() {
  whileBuilt((live) => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
    const parts = [...slides(), document.querySelector('.footer')];
    // Whatever lies across the middle of the screen.
    function paint() {
      const onWall = document.documentElement.classList.contains('has-wall');
      const part = parts.findLast((node) => node.getBoundingClientRect().top <= innerHeight / 2);
      meta.content = onWall ? WALL : getComputedStyle(part ?? parts[0]).getPropertyValue('--field');
    }
    const observer = new IntersectionObserver(paint, { rootMargin: '-50% 0px' });
    for (const part of parts) observer.observe(part);
    document.addEventListener('kodlab:wall', paint, { signal: live });
    onEnd(live, () => {
      observer.disconnect();
      meta.remove();
    });
  });
}
