// The Lab plates: each project acts out what it does in a small line drawing (src/scripts/lab-models/). Once the page
// is built and a drawing is mostly on screen, it plays its story once, a few seconds long, and rests on its last
// frame. Drawings that arrive together start a beat apart, after the plates' own entrance (reveal.js). Moving the
// mouse onto a plate, focusing its link or tapping its drawing plays it again. Leaving through the bottom edge resets
// a drawing, as the list rows do. With reduced motion every drawing simply shows its last frame.
// Styles: src/styles/site-lab.css.

import { createTimeline } from './lab-timeline.js';
import { MODELS } from './lab-models/index.js';

/** A drawing plays once this share of it is on screen. */
const SHOWN = 0.6;
const LEAD = 350;
const STAGGER = 250;
/** The part of every drawing that is always whole on screen: y 20 to 180 of its 320 × 200 units. */
const BAND = '0 20 320 160';

export function mountLab(list) {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const plates = new Map(); // drawing box -> plate

  /** Back to the first frame, waiting; with reduced motion, the last frame. */
  function arm(plate) {
    clearTimeout(plate.timer);
    plate.timeline?.cancel();
    plate.timeline = null;
    plate.state = 'still';
    if (reduce.matches) return;
    plate.timeline = createTimeline();
    plate.model.choreograph(plate.timeline);
    plate.state = 'armed';
  }

  function run(plate, delay = 0) {
    if (reduce.matches || !root.classList.contains('is-built')) return;
    arm(plate);
    plate.state = 'queued';
    plate.timer = setTimeout(() => {
      const { timeline } = plate;
      plate.state = 'playing';
      timeline.play();
      timeline.finished.then(() => {
        if (plate.timeline === timeline) plate.state = 'done';
      }, (error) => {
        // Cancelled by a reset or a newer run, which owns the plate now.
        if (error.name !== 'AbortError') throw error;
      });
    }, delay);
  }

  const replayable = (plate) => plate.state === 'done' || plate.state === 'armed';

  for (const li of list.querySelectorAll('li[data-model]')) {
    const box = document.createElement('div');
    box.className = 'lab-model';
    box.hidden = true;
    const plate = { li, box, state: 'still', timeline: null, timer: 0, hovering: false };
    plate.model = MODELS[li.dataset.model]({ replay: () => run(plate) });
    // The window fits the drawing's band and shows as much around it as its shape allows (see lab-models/index.js).
    plate.model.svg.setAttribute('viewBox', BAND);
    plate.model.svg.setAttribute('aria-hidden', 'true');
    box.append(plate.model.svg);
    // A drawing the mouse can play with has a button that does the same from the keyboard.
    if (plate.model.next) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lab-next';
      button.setAttribute('aria-label', list.dataset.retarget);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        plate.model.next();
      });
      box.append(button);
    }
    li.append(box);
    plates.set(box, plate);
    arm(plate);
  }

  // Scrolling slides plates under a resting pointer, and the browser reports that as the pointer moving onto them:
  // only a move of the mouse itself counts. The plate's handler runs before this one, so it sees the last position.
  let pointer = { x: NaN, y: NaN };
  document.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
  }, { passive: true });

  for (const plate of plates.values()) {
    plate.li.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || plate.hovering) return;
      if (event.clientX === pointer.x && event.clientY === pointer.y) return;
      plate.hovering = true;
      if (replayable(plate)) run(plate);
    });
    plate.li.addEventListener('pointerleave', () => {
      plate.hovering = false;
    });
    plate.li.addEventListener('focusin', (event) => {
      if (event.target.matches(':focus-visible') && replayable(plate)) run(plate);
    });
    plate.box.addEventListener('click', () => {
      if (replayable(plate)) run(plate);
    });
  }

  const observer = new IntersectionObserver((entries) => {
    if (!root.classList.contains('is-built')) return;
    const arriving = entries
      .filter((entry) => entry.intersectionRatio >= SHOWN && plates.get(entry.target).state === 'armed')
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
    arriving.forEach((entry, index) => run(plates.get(entry.target), LEAD + index * STAGGER));
    for (const entry of entries) {
      if (!entry.isIntersecting && entry.boundingClientRect.top >= entry.rootBounds.bottom) arm(plates.get(entry.target));
    }
  }, { threshold: [0, SHOWN], rootMargin: '0px 0px -1px 0px' });

  function observe() {
    observer.disconnect();
    for (const box of plates.keys()) observer.observe(box);
  }

  function armAll() {
    for (const plate of plates.values()) arm(plate);
  }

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

  observe();
  reduce.addEventListener('change', armAll);
  // A fresh look at what is on screen once the page is built; a rebuild starts every drawing over.
  document.addEventListener('kodlab:built', () => {
    moved = false;
    list.scrollTo({ left: 0, behavior: 'instant' });
    armAll();
    observe();
  });
  document.addEventListener('kodlab:raw', armAll);
}
