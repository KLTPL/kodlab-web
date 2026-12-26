// The address on Kontakt is a copy button. On the raw page it is a mail link; once the page is built, a button lies over
// it, the giant letters turn over one after another to say it is copied, and turn back. The button and its words are the
// <template> in src/components/Contact.astro. Where copying is refused, the address is selected instead, to be copied by hand:
// the slide says so in the label's place, and the button lets the pointer through to the address (site-contact.css).

import { calm, onEnd, story, wait } from '../motion/live.js';
import { keepStill } from '../motion/touch.js';
import { readLetters } from './letters.js';

const FLIP = 260;
/** A letter turned away, in degrees. Not quite edge on: Chrome would only paint it once it turns, and drop frames. */
const EDGE = 88;
const STAGGER = 16;
/** How long the word stands before the address comes back, and how long screen readers can find it. */
const HOLD = 1300;
const TOLD = 2500;
/** A refusal stands longer: it is there to be read, and the address to be copied. */
const REFUSED = 5000;
const LAND = 'cubic-bezier(0.2, 0.8, 0.3, 1.25)';
/** A finger that moves further than this many px plucks the address, and does not copy it. */
const TAP = 10;

export function mountCopy(signal, section, strings) {
  const email = section.querySelector('.email');
  const link = email.querySelector('a');
  const { href } = link;
  const address = href.replace('mailto:', '');
  const parts = section.querySelector('template').content.cloneNode(true);
  const button = parts.querySelector('button');
  const status = parts.querySelector('[role="status"]');
  let told = 0;
  link.removeAttribute('href');
  email.after(parts);
  onEnd(signal, () => {
    link.href = href;
    button.remove();
    status.remove();
    clearTimeout(told);
    section.classList.remove('is-refused');
  });

  function tell(message, refused = false) {
    clearTimeout(told);
    section.classList.toggle('is-refused', refused);
    // A screen reader may skip what it has just said: a no-break space more makes it another message.
    status.textContent = status.dataset.last === message ? `${message}\u00A0` : message;
    status.dataset.last = status.textContent;
    told = setTimeout(() => {
      status.textContent = '';
      section.classList.remove('is-refused');
    }, refused ? REFUSED : TOLD);
  }

  /** The word as it will stand: in the address's letters, as wide as the address. */
  function letters() {
    const lines = readLetters(email);
    const { style } = lines[0];
    const probe = document.createElement('span');
    probe.textContent = status.dataset.copied;
    probe.style.cssText = 'position: absolute; inset: 0 auto auto 0; visibility: hidden; white-space: pre; letter-spacing: 0; line-height: 1; font-size: 100px';
    Object.assign(probe.style, { fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontStretch: style.fontStretch });
    email.append(probe);
    const size = Math.min((100 * email.clientWidth) / probe.offsetWidth, section.clientHeight * 0.42);
    probe.style.fontSize = `${size}px`;
    probe.style.left = `${email.offsetLeft}px`;
    // Its own style goes with it: keep what the letters need.
    const { fontFamily, fontWeight, fontStretch } = style;
    const word = readLetters(probe).map((letter) => ({ ...letter, size, style: { fontFamily, fontWeight, fontStretch, letterSpacing: '0' } }));
    probe.remove();
    return word;
  }

  /** Turns letters over, one after another, from or to `EDGE`, where they are not seen. */
  const turn = (faces, from, to, easing, delay = 0) => Promise.all(faces.map((face, index) => {
    const [first, last] = [from, to].map((angle) => ({ opacity: angle ? 0 : 1, ...(!calm.matches && { transform: `perspective(900px) rotateX(${angle}deg)` }) }));
    // A turning letter is seen all the way.
    const seen = calm.matches ? [] : [{ opacity: 1, offset: from ? 0.01 : 0.99 }];
    return face.animate([first, ...seen, last], { duration: FLIP, delay: delay + index * STAGGER, easing, fill: 'both' }).finished;
  }));

  let until = 0;
  let saying = null;
  async function say(run) {
    const front = strings.faces();
    onEnd(run, () => {
      for (const face of front) for (const animation of face.getAnimations()) animation.cancel();
      section.classList.remove('is-copied');
    });
    const back = strings.say(run, letters());
    section.classList.add('is-copied');
    turn(front, 0, -EDGE, 'ease-in');
    await turn(back, EDGE, 0, LAND, FLIP);
    while (performance.now() < until) await wait(until - performance.now(), run);
    turn(back, 0, -EDGE, 'ease-in');
    await turn(front, EDGE, 0, LAND, FLIP);
  }

  let plucked = false;
  button.addEventListener('click', async ({ detail }) => {
    // The keyboard's click (0) comes without a press before it.
    if (plucked && detail > 0) return;
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      getSelection().selectAllChildren(link);
      tell(status.dataset.refused, true);
      return;
    }
    tell(status.dataset.copied);
    until = performance.now() + 2 * FLIP + HOLD;
    if (saying) return;
    saying = new AbortController();
    const run = AbortSignal.any([signal, saying.signal]);
    await story(run, () => say(run));
    saying.abort(new DOMException('Said', 'AbortError'));
    saying = null;
  });

  // On a phone the address is two lines, and copied by hand it would keep the break between them.
  document.addEventListener('copy', (event) => {
    if (String(getSelection()).replace(/\s/g, '') !== address) return;
    event.clipboardData.setData('text/plain', address);
    event.preventDefault();
  }, { signal });

  // The page stays where it is while the address is plucked.
  keepStill(signal, button);
  button.addEventListener('pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    plucked = false;
    const { pull, release } = strings.press(event);
    const done = new AbortController();
    // A mouse plucks as it passes over (string.js); its press only gives.
    if (event.pointerType !== 'mouse') {
      button.addEventListener('pointermove', (move) => {
        if (move.pointerId !== event.pointerId) return;
        plucked ||= Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) > TAP;
        if (plucked) pull(move);
      }, { signal: done.signal });
    }
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(type, () => {
        done.abort();
        release();
      }, { signal: done.signal });
    }
  });
}
