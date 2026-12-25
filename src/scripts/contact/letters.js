// Text on screen, letter by letter: where each one stands and how big it really is. The size has to be worked out, because
// CSS `text-fit` grows the type without changing its computed font size (about-reel.js has the same problem).

import { add } from '../motion/live.js';

/** Archivo, in em: a letter's box starts this far above the baseline (of its height), and a line of `line-height: 1`
    ends this far below it. */
const ASCENT = 0.878 / 1.088;
const LINE_DROP = 0.166;

/** The width of `text` at 100 px in an element's font, without letter spacing. */
function widthAt100(text, { fontFamily, fontWeight, fontStretch }) {
  const probe = document.createElement('span');
  probe.textContent = text;
  probe.style.cssText = 'position: fixed; visibility: hidden; white-space: pre; letter-spacing: 0; font-size: 100px; line-height: 1';
  Object.assign(probe.style, { fontFamily, fontWeight, fontStretch });
  document.body.append(probe);
  const { width } = probe.getBoundingClientRect();
  probe.remove();
  return width;
}

/** The size a text node, on one line, is really drawn at. */
function drawnSize(node, style) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const spacing = parseFloat(style.letterSpacing) || 0;
  return ((range.getBoundingClientRect().width - node.data.length * spacing) / widthAt100(node.data, style)) * 100;
}

/** Every character in `root`, in reading order: { char, box, baseline, size, style }. `box` and `baseline` are on screen. */
export function readLetters(root) {
  const letters = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.data.trim()) continue;
    const style = getComputedStyle(node.parentElement);
    const size = drawnSize(node, style);
    for (let offset = 0; offset < node.data.length; offset += 1) {
      range.setStart(node, offset);
      range.setEnd(node, offset + 1);
      const box = range.getBoundingClientRect();
      letters.push({ char: node.data[offset], box, size, style, baseline: box.top + box.height * ASCENT });
    }
  }
  return letters;
}

/**
 * A copy of one letter over the original, in `parent`, whose box on screen is `origin`. It turns around the middle of its
 * foot, `foot` px under the baseline. Returns the copy and what is inside it, the letter itself.
 */
export function copyLetter(signal, parent, origin, { char, box, size, style, baseline }, foot) {
  const node = add(signal, parent, 'span');
  const face = document.createElement('span');
  face.textContent = char;
  face.style.bottom = `${-LINE_DROP}em`;
  // The letter turns over around the middle of its body.
  face.style.transformOrigin = `50% ${(1 - LINE_DROP - 0.36) * 100}%`;
  node.append(face);
  Object.assign(node.style, {
    left: `${box.left - origin.left}px`,
    top: `${baseline - origin.top}px`,
    fontFamily: style.fontFamily,
    fontWeight: style.fontWeight,
    fontStretch: style.fontStretch,
    fontSize: `${size}px`,
    letterSpacing: style.letterSpacing,
    transformOrigin: `${box.width / 2}px ${foot}px`,
  });
  return { node, face };
}
