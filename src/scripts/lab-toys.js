// Once a Lab plate has told its story, its drawing is the visitor's: seats fill, water runs, the bot plays draughts back
// (lab-toys/). A move of the mouse over the drawing is enough to start; a press during the story skips to its end. A
// finger does the same as the mouse (lab-finger.js). From the keyboard, a button over the drawing does what a press would.
// What the visitor has done stays until the page is taken apart.
// The toys are fetched when the first story starts: the landing page does without them.

import { withFinger } from './lab-finger.js';
import { showHand } from './lab-hand.js';
import { calm, onEnd, touch } from './motion/live.js';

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
 * Returns `invite`, to be called once the story is over, `demo`, which has the hand play once as a mouse would, and
 * `end`, which puts the drawing back.
 */
export function mountToy(plate, label) {
  const { li, box, model: { svg } } = plate;
  const by = { finger: touch.matches, slack: 0, hand: false }; // who plays (lab-toys/contract.ts)
  let playing = null; // the toy from its first touch on
  let life = new AbortController(); // until the drawing is put back
  let over = false;
  let pressed = false;

  function at({ clientX, clientY }) {
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
    return { x, y };
  }
  const ready = () => plate.state === 'told' && !calm.matches;

  /** Resolves to the toy, started if need be, or to null if the drawing is not the visitor's any more. */
  async function start() {
    const TOYS = await loadToys();
    if (!ready()) return null;
    playing ??= TOYS[li.dataset.model](svg, life.signal, by);
    return playing;
  }
  /** Hands the toy to `use`; one still on its way answers as soon as it is here. */
  const play = (use) => start().then((toy) => { if (toy) use(toy); });
  const finger = withFinger(plate, { by, at, ready, start, playing: () => playing });
  const wind = () => { if (plate.state === 'telling') plate.skip(); };
  function end() {
    life.abort(new DOMException('Toy put away', 'AbortError'));
    life = new AbortController();
    playing = null;
    over = false;
    finger.end();
  }
  const byMouse = () => Object.assign(by, { finger: false, slack: 0 });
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
    byMouse();
    const point = at(event);
    play((toy) => { if (over) toy.move(point); });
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
    byMouse();
    const point = at(event);
    play((toy) => toy.down(point));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    li.addEventListener(type, (event) => {
      if (!pressed) return;
      pressed = false;
      const point = at(event);
      play((toy) => toy.up(point));
    });
  }
  // A tap; the mouse has had its answer on the press. Ahead of what the drawing itself does with a click.
  box.addEventListener('click', (event) => {
    if (event.target.closest('button') || calm.matches) return;
    event.stopPropagation();
    if (pointer.type === 'mouse') return;
    wind();
    finger.tap(event);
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

  /** Resolves once the hand has gone, which it does at the latest when `signal` ends. */
  async function demo(signal) {
    const { signal: here } = life;
    const toy = await start();
    if (!toy || signal.aborted || here.aborted) return;
    byMouse();
    const hand = showHand(svg, toy, by, here, { mouse: true });
    onEnd(signal, hand.go);
    await hand.gone;
  }

  return { invite: () => finger.invite(life.signal), demo, end };
}
