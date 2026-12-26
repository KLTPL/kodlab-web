// The hand that says, on a touch screen, that a Lab drawing is there to be played with (lab-finger.js). Nothing hovers
// there, and a still drawing looks like a link. Once the drawing has told its story, the hand comes to what is loose in it
// and does with it what a finger could: the toy answers, as it would a finger. Then it waits there for the visitor, and is
// gone at their first touch.
// With a mouse it comes to one drawing only, does its thing and goes (lab-demo.js).

import { mix, onEnd, story, tween, wait } from './motion/live.js';

const NS = 'http://www.w3.org/2000/svg';
/** ms: to come in, to press, to go 100 units and at least, and to let the visitor see what came of it. */
const [COME, PRESS, DRAG, LEAST, SEEN] = [420, 150, 900, 300, 800];
/** ms a mouse is over a thing before it presses it: the toy shows what it answers to a mere move. */
const OVER = 450;
/** The fingertip lies this far below the middle of what it touches, so that shows. */
const BELOW = 7;
const HAND = 'M-4 4A4 4 0 0 1 4 4V14.5C5 12.4 9.8 12.6 10.5 15.4C12 13.8 15.8 14.6 16 17.4C17.6 16.2 21 17 21 20.2V27C21 34 16.5 38 10 38H6.5C1.5 38 -2 36 -4.6 32L-11.2 22.6C-12.8 19.9 -9 16.9 -6.5 19.4L-4 22Z';

const smooth = (t) => t * t * (3 - 2 * t);

/** Resolves with the toy's next hint as soon as it has one. */
async function next(toy, signal) {
  let hint = toy.hint();
  while (!hint) {
    await wait(120, signal);
    hint = toy.hint();
  }
  return hint;
}

/**
 * Shows how to play with `toy` in its drawing. Returns `nudge()`, which draws the eye to the hand again, and `go()`, for
 * the visitor's own first touch: whatever the hand holds is let go. As a `mouse`, it is over things before it presses
 * them, and does not wait for the visitor, but what it has lit stays lit: the next move is theirs. `gone` resolves once it
 * has left the drawing.
 */
export function showHand(svg, toy, by, signal, { mouse = false } = {}) {
  const own = new AbortController();
  const live = AbortSignal.any([signal, own.signal]);
  const layer = document.createElementNS(NS, 'g');
  layer.setAttribute('class', 'lab-hand');
  layer.innerHTML = `<g><circle class="ring pop" r="13" /><g class="palm"><path d="${HAND}" /><path class="folds" d="M4 14.5V20M10.5 15.6V20.5M16 17.6V21.5" /></g></g>`;
  const [ring, palm] = layer.firstElementChild.children;
  let held = null; // where the hand took what it holds
  let waits = false;
  let left;
  const gone = new Promise((resolve) => { left = resolve; });

  const put = ({ x, y }) => layer.setAttribute('transform', `translate(${x.toFixed(2)} ${(y + BELOW).toFixed(2)})`);
  const lean = (down) => palm.animate([{}, { scale: down ? 0.84 : 1 }], { duration: PRESS, easing: 'ease-out', fill: 'forwards' });
  const spread = () => ring.animate([{ scale: 0.3, opacity: 0.9 }, { scale: 1.5, opacity: 0 }], { duration: 620, easing: 'ease-out' });

  /** Along the path, with `step` at every place on the way. */
  async function follow(path, step) {
    for (const [index, to] of path.slice(1).entries()) {
      const from = path[index];
      const ms = Math.max(LEAST, (Math.hypot(to.x - from.x, to.y - from.y) / 100) * DRAG);
      await tween(ms, (t) => step({ x: mix(from.x, to.x, smooth(t)), y: mix(from.y, to.y, smooth(t)) }), live);
    }
  }
  async function tap() {
    lean(true);
    spread();
    await wait(PRESS, live);
    lean(false);
    await wait(PRESS + 60, live);
  }

  function letGo(at) {
    toy.up(at);
    held = null;
    by.hand = false;
  }

  async function show() {
    const { path } = await next(toy, live);
    put(path[0]);
    svg.append(layer);
    layer.firstElementChild.animate([{ opacity: 0, translate: '14px 26px' }, {}], { duration: COME, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' });
    await wait(COME, live);
    if (mouse) toy.move(path[0]);
    await wait(mouse ? OVER : 120, live);
    lean(true);
    spread();
    held = path[0];
    by.hand = true;
    toy.down(path[0]);
    await wait(PRESS, live);
    await follow(path, (at) => {
      put(at);
      toy.move(at);
    });
    letGo(path.at(-1));
    lean(false);
    await wait(SEEN, live);
    if (mouse) {
      leave(COME);
      return;
    }
    const { path: [rest] } = await next(toy, live);
    await follow([path.at(-1), rest], put);
    waits = true;
    nudge();
  }

  function nudge() {
    if (!waits) return;
    story(live, async () => {
      await tap();
      await tap();
    });
  }

  function leave(ms = 160) {
    if (live.aborted) return;
    own.abort(new DOMException('The visitor plays', 'AbortError'));
    waits = false;
    if (held) letGo(held);
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished
      .then(remove, (error) => { if (error.name !== 'AbortError') throw error; });
  }
  function remove() {
    layer.remove();
    left();
  }

  onEnd(signal, remove);
  story(live, show);
  return { nudge, go: () => leave(), gone };
}
