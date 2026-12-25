// Clears what the visitor has drawn on the Oferta slide (offer-pencil.js): each line runs back the way it was drawn. The
// button is the <template> in src/components/Offer.astro. Styles: src/styles/site-offer-art.css.

import { onEnd, story, tween } from './motion/live.js';

const BACK = 380;

/** The button, hidden until there is something to clear. */
export function clearButton(live, section, clear) {
  const button = section.querySelector('template').content.cloneNode(true).querySelector('button');
  section.append(button);
  button.addEventListener('click', clear, { signal: live });
  onEnd(live, () => button.remove());
  return button;
}

/** Runs the lines back to where they began, all at once, and removes them. */
export function unDraw(live, paths) {
  const lines = paths.map((path) => ({ path, length: path.getTotalLength() }));
  for (const { path, length } of lines) path.style.strokeDasharray = `${length} ${length + 9}`;
  return story(live, async () => {
    await tween(BACK, (p) => {
      for (const { path, length } of lines) path.style.strokeDashoffset = length * p * p * (3 - 2 * p);
    }, live);
    for (const { path } of lines) path.remove();
  });
}
