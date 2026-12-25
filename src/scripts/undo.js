// The two ways back to the raw page. "Zbuduj od zera" on the hero is the build played backwards: the menu and the greeting
// go, last in first out, then the giant name shrinks and grows its serifs back (wordmark/morph.js), and the plain page
// comes back in the room it leaves. "Pokaż bez CSS" in the footer peels the design off the page like a sticker (peel.js).
// With reduced motion both simply take the CSS away.

import { unbuild } from './build.js';
import { sweepTo } from './jump.js';
import { calm, story, wait } from './motion/live.js';
import { peelOff } from './peel.js';

let run = null;

export function mountUndo() {
  const answer = (button, undo) => button.addEventListener('click', () => {
    if (calm.matches) unbuild();
    else undo();
  });
  answer(document.querySelector('.nav .unbuild'), () => {
    if (run) return;
    run = new AbortController();
    const { signal } = run;
    story(signal, () => brush(signal)).finally(() => { run = null; });
  });
  answer(document.querySelector('.footer .unbuild'), peelOff);
  // The raw page's button works at once, even while the last letters are on their way.
  document.addEventListener('kodlab:building', () => run?.abort(new DOMException('Built again', 'AbortError')));
}

async function brush(signal) {
  const [{ flyLetters, readRaw }, { readWordmark }] = await Promise.all([import('./wordmark/morph.js'), import('./wordmark/read.js')]);
  if (!await sweepTo(0)) return;
  const leaving = [...document.querySelectorAll('.nav, .lede, .slide-hint, .wall-button')].map((node) => node.animate(
    [{}, { opacity: 0, filter: 'blur(6px)', translate: '0 -0.5rem' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }));
  await wait(200, signal);
  const mark = readWordmark();
  unbuild();
  for (const animation of leaving) animation.cancel();
  const uncover = underneath();
  await flyLetters(signal, { raw: readRaw(), mark, back: true, uncover });
  uncover(-Infinity);
}

/**
 * The raw page's blocks stay away as long as the name covers their place. Returns what to call with the name's lowest
 * point on screen: the blocks below it come in.
 */
function underneath() {
  // A table's caption is not part of its box in Firefox and would not fade with it: its parts go one by one.
  const blocks = document.querySelectorAll('.intro > :not(.wordmark, nav, template), main > section > :not(table), main table > *, .footer > *');
  const waiting = new Map();
  for (const block of blocks) {
    const { top, height } = block.getBoundingClientRect();
    if (!height || top > innerHeight) continue;
    const animation = block.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    animation.pause();
    waiting.set(animation, top);
  }
  return (foot) => {
    for (const [animation, top] of waiting) {
      if (top < foot) continue;
      animation.play();
      waiting.delete(animation);
    }
  };
}
