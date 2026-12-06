// The hero's greeting types itself out once the page is built. A caret blinks at the start of the empty paragraph,
// "Cześć, jestem Kacper." and "Robię strony internetowe." come in a letter at a time, the caret stops on that full
// stop for a second, adds two more dots, and types "i nie tylko." on the line below; then it blinks a while and goes.
// The text itself is never touched: what is still to come is only painted transparent (a CSS highlight), so every
// line keeps its final layout and screen readers get the whole paragraph throughout. The caret stands at the edge
// of the last typed letter's box.
// Unbuilding stops it. With reduced motion, or a browser without CSS highlights, the paragraph is simply there.
// Styles: src/styles/site-lede-type.css.

const HIGHLIGHT = 'lede-untyped';
/** The caret blinks once before the first letter. */
const START = 800;
/** A letter's time, varied a little so it reads as a hand on a keyboard; a space, a comma and a full stop take
    longer. */
const LETTER = 48;
const JITTER = [0, 14, -9, 6, -12, 10, -4, 8, -6];
const SPACE = 85;
const COMMA = 170;
const STOP = 330;
/** "internetowe." stands for a second before the two more dots. */
const THINK = 1000;
const DOT = 160;
/** After the last letter, the caret blinks this long, then fades. */
const LINGER = 1600;
const FADE = 400;

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

export function mountLedeType(lede) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!('highlights' in CSS)) return;

  // Every character in reading order, with where it lives; a run of spaces collapses to its first. Read once the
  // page is built: the raw page has a greeting of its own (src/scripts/build.js swaps them).
  let chars = [];
  // The second of the three dots: the caret thinks before it.
  let think = 0;

  function read() {
    chars = [];
    const walker = document.createTreeWalker(lede, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let offset = 0; offset < node.data.length; offset += 1) {
        const char = node.data[offset];
        const space = /\s/.test(char);
        if (space && chars.at(-1)?.space) continue;
        chars.push({ node, offset, char: space ? ' ' : char, space });
      }
    }
    think = chars.map(({ char }) => char).join('').indexOf('...') + 1;
  }

  const caret = document.createElement('i');
  caret.className = 'lede-caret';
  caret.setAttribute('aria-hidden', 'true');
  let controller = null;

  /** How long the hand takes before typing character `index`. */
  function gap(index) {
    if (index === 0) return START;
    if (index === think) return THINK;
    const before = chars[index - 1].char;
    if (before === '.') return chars[index].char === '.' ? DOT : STOP;
    if (before === ',') return COMMA;
    if (before === ' ') return SPACE;
    return LETTER + JITTER[index % JITTER.length];
  }

  function box(index) {
    const { node, offset } = chars[index];
    const range = document.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset + 1);
    return range.getBoundingClientRect();
  }

  /** Hides everything from character `index` on. One range per text node: Safari does not paint a highlight on a
      text node that is a direct child of the paragraph when the range ends on the paragraph itself. */
  function hideFrom(index) {
    const ranges = [];
    for (const { node } of chars.slice(index)) {
      if (ranges.at(-1)?.startContainer === node) continue;
      const range = document.createRange();
      range.setStart(node, node === chars[index].node ? chars[index].offset : 0);
      range.setEnd(node, node.length);
      ranges.push(range);
    }
    CSS.highlights.set(HIGHLIGHT, new Highlight(...ranges));
  }

  /** Puts the caret at the left edge of character `index`, or at the right edge of it when `after`. */
  function place(index, after) {
    const letter = box(index);
    const frame = lede.getBoundingClientRect();
    caret.style.left = `${(after ? letter.right : letter.left) - frame.left}px`;
    caret.style.top = `${letter.top - frame.top}px`;
    caret.style.height = `${letter.height}px`;
  }

  /** The caret goes where the hand is after typing character `index`: past a letter, or before the next one after a
      space, which takes it down a line when the line breaks there. */
  function follow(index) {
    if (chars[index].space && index + 1 < chars.length) place(index + 1, false);
    else place(index, true);
  }

  async function type(signal) {
    read();
    hideFrom(0);
    place(0, false);
    lede.append(caret);
    for (let index = 0; index < chars.length; index += 1) {
      const pause = gap(index);
      // Still while the hand types, blinking while it waits.
      caret.classList.toggle('is-typing', pause < STOP);
      await wait(pause, signal);
      caret.classList.add('is-typing');
      hideFrom(index + 1);
      follow(index);
    }
    caret.classList.remove('is-typing');
    await wait(LINGER, signal);
    caret.classList.add('is-leaving');
    await wait(FADE, signal);
    stop();
  }

  function stop() {
    controller?.abort(new DOMException('Typing stopped', 'AbortError'));
    controller = null;
    CSS.highlights.delete(HIGHLIGHT);
    caret.remove();
    caret.className = 'lede-caret';
  }

  document.addEventListener('kodlab:built', () => {
    stop();
    if (reduce.matches) return;
    controller = new AbortController();
    type(controller.signal).catch((error) => {
      // Stopped by an unbuild, which owns the paragraph now.
      if (error.name !== 'AbortError') throw error;
    });
  });
  document.addEventListener('kodlab:raw', stop);
}
