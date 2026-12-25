// The paper plane on O mnie. Once the reel has landed on the right answer (about-reel.js), the wrong ones come back on a
// sheet of paper that folds itself into a plane for the visitor to throw (plane/plane.js). It is fetched when the slide is a
// screen away. With reduced motion, or without WebGL 2, the slide simply goes without it.
// Its words are the section's `data-plane` (src/components/About.astro). Styles: src/styles/site-about-plane.css.

import { entrance } from './arrivals.js';
import { calm, onEnd, whileBuilt } from './motion/live.js';

/** `landed()` resolves once the reel has done its part. */
export function mountAboutPlane(section, landed) {
  let plane = null;
  let need = null; // fetches it, once for each time the page is built

  whileBuilt((live) => {
    let coming = null;
    need = () => (coming ??= import('./plane/plane.js').then(({ makePlane }) => {
      plane = live.aborted ? null : makePlane(live, section, JSON.parse(section.dataset.plane));
    }));
    onEnd(live, () => { plane = null; });
    if (calm.matches) return;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      need();
    }, { rootMargin: '100% 0px' });
    near.observe(section);
    onEnd(live, () => near.disconnect());
  });

  entrance(section, {
    async play(signal) {
      if (calm.matches) return;
      await Promise.all([need(), landed()]);
      signal.throwIfAborted();
      await plane?.enter(signal);
    },
    rewind: () => plane?.hide(),
  });
}
