// Once a Lab plate has told its story, its drawing is the visitor's: seats fill, water runs, the bot plays draughts back
// (lab-toys/). A move of the mouse over the drawing is enough to start; a press during the story skips to its end. A
// finger scrolls the page and swipes the plates, so there it only taps. From the keyboard, a button over the drawing
// does what a press would. What the visitor has done stays until the page is taken apart.
// The toys are fetched when the first story starts: the landing page does without them.

import { calm } from './motion/live.js';

// Scrolling slides plates under a resting pointer, and the browser reports that as a move onto them: only a move of the
// mouse itself counts. A plate's own listener runs before this one, so it still sees where the pointer was.
let pointer = { x: NaN, y: NaN, type: 'mouse' };
const remember = ({ clientX, clientY, pointerType }) => { pointer = { x: clientX, y: clientY, type: pointerType }; };
document.addEventListener('pointermove', remember, { passive: true });
document.addEventListener('pointerdown', remember, { passive: true });

let toys = null;
/** Resolves to the toys by name. */
export const loadToys = () => (toys ??= import('./lab-toys/index.js').then(({ TOYS }) => TOYS));

/**
 * Lets the visitor play with one plate. `plate` is lab.js's: { li, box, model, state }, with `skip()` to end its story.
 * Returns `end`, which puts the drawing back.
 */
export function mountToy(plate, label) {
  const { li, box, model: { svg } } = plate;
  let playing = null; // the toy from its first touch on, with its controller
  let over = false;
  let pressed = false;

  function at({ clientX, clientY }) {
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
    return { x, y };
  }
  const ready = () => plate.state === 'told' && !calm.matches;

  /** Starts the toy if need be and hands it to `use`; a toy still on its way answers as soon as it is here. */
  async function play(use) {
    const TOYS = await loadToys();
    if (!ready()) return;
    if (!playing) {
      const controller = new AbortController();
      playing = { controller, ...TOYS[li.dataset.model](svg, controller.signal) };
    }
    use(playing);
  }
  const wind = () => { if (plate.state === 'telling') plate.skip(); };
  function end() {
    playing?.controller.abort(new DOMException('Toy put away', 'AbortError'));
    playing = null;
    over = false;
  }
  function leave() {
    if (over) playing?.leave();
    over = false;
  }

  li.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !ready() || (event.clientX === pointer.x && event.clientY === pointer.y)) return;
    if (!box.contains(event.target) && !li.hasPointerCapture(event.pointerId)) {
      leave();
      return;
    }
    over = true;
    const point = at(event);
    play((toy) => { if (over) toy.move?.(point); });
  });
  li.addEventListener('pointerleave', leave);
  box.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.pointerType !== 'mouse' || calm.matches) return;
    wind();
    if (!ready()) return;
    event.preventDefault(); // no text selection from a drag
    li.setPointerCapture(event.pointerId);
    over = true;
    pressed = true;
    const point = at(event);
    play((toy) => toy.down(point));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    li.addEventListener(type, (event) => {
      if (!pressed) return;
      pressed = false;
      const point = at(event);
      play((toy) => toy.up?.(point));
    });
  }
  // A tap; the mouse has had its answer on the press. Ahead of what the drawing itself does with a click.
  box.addEventListener('click', (event) => {
    if (event.target.closest('button') || calm.matches) return;
    event.stopPropagation();
    if (pointer.type === 'mouse') return;
    wind();
    const point = at(event);
    play((toy) => {
      toy.down(point);
      toy.up?.(point);
    });
  }, { capture: true });

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lab-play';
  button.setAttribute('aria-label', label);
  // With reduced motion only the graph still answers (lab-models/grafy.js).
  const offer = () => { button.hidden = calm.matches && !plate.model.next; };
  button.addEventListener('click', () => {
    if (calm.matches) {
      plate.model.next();
      return;
    }
    wind();
    play((toy) => toy.act());
  });
  box.append(button);
  offer();
  calm.addEventListener('change', offer);

  return end;
}
