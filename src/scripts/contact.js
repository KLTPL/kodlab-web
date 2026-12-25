// Kontakt, the last slide: "Gotowe." is stamped on it (contact/stamp.js), the hit rings the string the address stands on
// (contact/string.js) and nudges the text beside it, and the address is a button that copies itself (contact/copy.js).
// All of it is fetched when the slide is a screen away; until then the address is the raw page's mail link. With reduced
// motion the word is simply there and nothing rings. Styles: src/styles/site-contact.css.

import { entrance } from './arrivals.js';
import { calm, onEnd, whileBuilt } from './motion/live.js';
import { springEasing } from './motion/spring.js';

/** The slide has just come to rest: a moment before the stamp drops in, in ms. */
const PAUSE = 120;
const NUDGE = springEasing({ response: 0.34, damping: 0.45 });

export function mountContact(section) {
  const heading = section.querySelector('h2');
  const text = section.querySelector('p');
  let need = null; // fetches the slide's parts, once
  let plain = false; // they could not be had

  whileBuilt((live) => {
    let parts = null;
    plain = false;
    need = () => (parts ??= prepare(live).catch((error) => {
      if (live.aborted) return null;
      // The slide is then as the raw page had it: the word is there, the address is a mail link.
      plain = true;
      heading.style.opacity = '';
      throw error;
    }));
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      need();
    }, { rootMargin: '100% 0px' });
    near.observe(section);
    onEnd(live, () => near.disconnect());
  });

  async function prepare(live) {
    const [{ makeStrings }, { mountCopy }, { makeStamp }] = await Promise.all([
      import('./contact/string.js'), import('./contact/copy.js'), import('./contact/stamp.js')]);
    live.throwIfAborted();
    const strings = makeStrings(live, section);
    mountCopy(live, section, strings);
    const seen = new AbortController();
    return { strings, seen, stamp: calm.matches ? null : makeStamp(AbortSignal.any([live, seen.signal]), section, heading) };
  }

  /** The word is on the slide, and everything on it feels the hit. `at` is where, 0 to 1 across the slide. */
  function hit(strings, at) {
    heading.style.opacity = '';
    if (calm.matches) return;
    strings.strike(at, 0.85);
    text.animate([{ translate: '0 0.4rem' }, { translate: '0 0' }], NUDGE);
  }

  entrance(section, {
    share: 0.93,
    async play(signal) {
      const parts = await need();
      if (signal.aborted) return;
      const { strings, stamp, seen } = parts;
      strings.fit();
      if (stamp) {
        await stamp.play(signal, PAUSE, (at) => hit(strings, at));
        seen.abort(); // it comes once, and its scene is not needed again
      } else hit(strings, 0.8);
    },
    rewind: () => { heading.style.opacity = calm.matches || plain ? '' : '0'; },
    clear: () => { heading.style.opacity = ''; },
  });
}
