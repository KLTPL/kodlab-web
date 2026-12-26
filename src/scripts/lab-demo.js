// The Lab with a mouse: the drawings answer a mere move over them, but at rest they pass for pictures. So once the Lab has
// gone quiet, the hand that shows touch screens how to play (lab-hand.js) comes to one drawing, plays with it once and
// goes. It is gone as soon as the visitor moves onto a drawing, and does not come to one who has pressed any: they know.

import { entrance } from './arrivals.js';
import { calm, touch, wait } from './motion/live.js';

/** The drawings that show it best, by their model. The second is for a visitor whose pointer rests on the first. */
const BEST = ['szachy', 'grafy'];
/** For this many ms no story has been told, and the visitor has not moved over a drawing. */
const QUIET = 900;
/** ms between two looks at whether it is quiet. */
const LOOK = 150;

/** `plates` are lab.js's. */
export function mountDemo(list, plates) {
  const best = BEST.map((name) => plates.find(({ li }) => li.dataset.model === name));
  let knows = false;
  let moved = -Infinity; // when the visitor last moved over a drawing
  let show = null; // ends the hand's visit

  const stop = () => show?.abort(new DOMException('The visitor plays', 'AbortError'));
  const press = ({ target }) => {
    if (!target.closest('.lab-model')) return;
    knows = true;
    stop();
  };
  // Captured: the hand lets go before the toy hears of the visitor.
  list.addEventListener('pointerdown', press, { capture: true });
  list.addEventListener('click', press, { capture: true }); // the keyboard's button
  list.addEventListener('pointermove', ({ target, movementX, movementY }) => {
    // A slide coming in under a resting pointer is reported as a move of 0.
    if (!target.closest('.lab-model') || (movementX === 0 && movementY === 0)) return;
    moved = performance.now();
    stop();
  }, { capture: true, passive: true });
  document.addEventListener('kodlab:wall', stop);

  function isFree({ li, box, state }) {
    const { top, bottom } = box.getBoundingClientRect();
    return state === 'told' && top >= 0 && bottom <= innerHeight && !li.matches(':hover');
  }

  /** Resolves to the plate to show, once it is quiet, or to null for a visitor who knows. */
  async function turn(signal) {
    let busy = performance.now();
    for (;;) {
      await wait(LOOK, signal);
      if (knows) return null;
      const now = performance.now();
      if (document.documentElement.classList.contains('has-wall') || plates.some(({ state }) => state === 'telling')) busy = now;
      const plate = now - Math.max(busy, moved) > QUIET && best.find(isFree);
      if (plate) return plate;
    }
  }

  entrance(list, {
    async play(signal) {
      if (calm.matches || touch.matches) return;
      const plate = await turn(signal);
      if (!plate) return;
      show = new AbortController();
      await plate.demo(AbortSignal.any([signal, show.signal]));
      show = null;
    },
    rewind() {},
    clear() { knows = false; },
  });
}
