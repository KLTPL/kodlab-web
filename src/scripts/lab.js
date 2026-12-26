// The Lab plates: each project acts out what it does in a small line drawing (src/scripts/lab-models/). When its plate
// has come to the visitor (arrivals.js), dealt from the pile on desktop (lab-deal.js), a drawing tells its story once, a
// few seconds long, and rests on its last frame. From then on it is the visitor's to play with (lab-toys.js); a hand says
// so, on a touch screen in each (lab-hand.js), with a mouse in one of them (lab-demo.js).
// Drawings that arrive together start a beat apart. With reduced motion every drawing simply shows its last frame.
// Styles: src/styles/site-lab.css.

import { entrance } from './arrivals.js';
import { mountDeal } from './lab-deal.js';
import { mountDemo } from './lab-demo.js';
import { createTimeline } from './lab-timeline.js';
import { loadToys, mountToy } from './lab-toys.js';
import { MODELS } from './lab-models/index.js';
import { calm, onEnd, wait } from './motion/live.js';

/** A drawing plays once this share of it is on screen. */
const SHOWN = 0.6;
/** After a plate's own entrance, and between two drawings that arrive together. */
const LEAD = 350;
const STAGGER = 250;
/** The same after a plate has been dealt: the plates themselves come a beat apart. */
const DEALT_LEAD = 120;
/** The part of every drawing that is always whole on screen: y 20 to 180 of its 320 × 200 units. */
const BAND = '0 20 320 160';

/** Resolves once a plate is in front of the visitor. On a phone the one beside it is dealt past them, and shows an edge. */
function inFront(box, signal) {
  return new Promise((resolve, reject) => {
    const observer = new IntersectionObserver((entries) => {
      if (entries.at(-1).intersectionRatio >= SHOWN) resolve();
    }, { threshold: SHOWN });
    observer.observe(box);
    onEnd(signal, () => {
      observer.disconnect();
      reject(signal.reason);
    });
  });
}

export function mountLab(list) {
  const landing = mountDeal(list);
  mountDemo(list, [...list.querySelectorAll('li[data-model]')].map((li) => mountPlate(li, landing)));

  // On a phone the plates are a sideways track (site-phone.css). Safari re-snaps it as the design goes on and the
  // drawings come in, and can settle on a later plate: until the visitor moves the track, it stays on the first.
  let moved = false;
  const move = () => { moved = true; };
  for (const type of ['pointerdown', 'wheel', 'keydown', 'focusin']) list.addEventListener(type, move, { passive: true });
  // The track's arrows (lab-swipe.js) are outside it.
  list.closest('section').addEventListener('click', move);
  list.addEventListener('scroll', () => {
    if (!moved && list.scrollLeft !== 0) list.scrollTo({ left: 0, behavior: 'instant' });
  }, { passive: true });
  document.addEventListener('kodlab:built', () => {
    moved = false;
    list.scrollTo({ left: 0, behavior: 'instant' });
  });
}

function mountPlate(li, landing) {
  const box = document.createElement('div');
  box.className = 'lab-model';
  box.hidden = true;
  const model = MODELS[li.dataset.model]();
  // The window fits the drawing's band and shows as much around it as its shape allows (see lab-models/index.js).
  model.svg.setAttribute('viewBox', BAND);
  model.svg.setAttribute('aria-hidden', 'true');
  box.append(model.svg);
  li.append(box);

  let timeline = null;
  const plate = {
    li,
    box,
    model,
    state: 'waiting', // for its story, then telling it, then told
    /** Straight to the story's last frame. */
    skip() {
      timeline.finish();
      plate.state = 'told';
    },
  };
  const toy = mountToy(plate, li.dataset.play);

  /** Back to the story's first frame, waiting; with reduced motion, its last. */
  function arm() {
    toy.end();
    timeline?.cancel();
    timeline = null;
    plate.state = calm.matches ? 'told' : 'waiting';
    if (calm.matches) return;
    timeline = createTimeline();
    model.choreograph(timeline);
  }

  async function tell(signal, order) {
    if (calm.matches) return;
    loadToys();
    const landed = landing(li);
    await landed;
    await inFront(box, signal);
    await wait(landed ? DEALT_LEAD : LEAD + order * STAGGER, signal);
    plate.state = 'telling';
    timeline.play();
    await timeline.finished;
    plate.state = 'told';
    toy.invite();
  }

  arm();
  entrance(box, { share: SHOWN, play: tell, rewind: arm });
  calm.addEventListener('change', () => { if (calm.matches) arm(); });
  return Object.assign(plate, { demo: toy.demo });
}
