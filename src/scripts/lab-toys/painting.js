// Dotknij obrazu as a toy: the pointer is the finger. What it passes over trembles and rings; after the first press
// the painting also sounds, each thing in its own voice; a double press on a thing opens its description. Under a real
// finger the drawn one stays where it was left.

import { bell, chirp, hum, isAudible, unlock, wood } from './voices.js';
import { clamp, loop, onEnd } from '../motion/live.js';
import { Spring } from '../motion/spring.js';

const NS = 'http://www.w3.org/2000/svg';
const REST = { x: 210, y: 72 };
const hill = (x) => 134 - 9 * Math.cos((x - 160) / 24) - (x > 190 ? (x - 190) * 0.12 : 0);
const THINGS = [
  { name: 'tree', at: [112, 98], reach: 20, play: () => wood(196) },
  { name: 'sun', at: [210, 68], reach: 18, play: () => bell(659) },
  { name: 'birds', at: [158, 57], reach: 15, play: chirp },
];

export default function painting(svg, signal, by) {
  const finger = svg.querySelector('.finger');
  const bubble = svg.querySelector('.bubble');
  const birds = [...svg.querySelectorAll(':scope > path.thin')].at(-1);
  const nodes = { tree: svg.querySelector('.tree'), sun: svg.querySelector('.sun'), birds };
  const layer = document.createElementNS(NS, 'g');
  finger.parentElement.before(layer);
  const [x, y] = [new Spring({ response: 0.16, damping: 0.9, value: REST.x }), new Spring({ response: 0.16, damping: 0.9, value: REST.y })];
  const press = new Spring({ response: 0.18, damping: 0.6 });
  let on = null;
  let audible = false;
  let last = { name: null, time: 0 };
  let running = [bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })];

  const wake = loop(signal, (dt) => {
    for (const spring of [x, y, press]) spring.step(dt);
    finger.style.translate = `${(x.value - REST.x).toFixed(2)}px ${(y.value - REST.y + press.value * 3).toFixed(2)}px`;
    return ![x, y, press].every((spring) => spring.resting(0.02));
  });

  function touch(thing, strength) {
    const [cx, cy] = thing.at;
    for (let i = 0; i < 2 + strength; i += 1) {
      const ring = document.createElementNS(NS, 'circle');
      Object.entries({ class: 'ring pop', cx, cy, r: 10 }).forEach(([key, value]) => ring.setAttribute(key, value));
      layer.append(ring);
      ring.animate([{ opacity: 0.4 + strength * 0.5, scale: 1 }, { opacity: 0, scale: 2.4 + strength }], { duration: 850, delay: i * 150, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'both' })
        .finished.then(() => ring.remove(), (error) => { if (error.name !== 'AbortError') throw error; });
    }
    nodes[thing.name].animate([0, 1.6, -1.6, 1.4, -1.4, 0.8, -0.8, 0].map((dx) => ({ translate: `${dx * (0.6 + strength)}px 0` })), 380);
    if (audible && (strength || isAudible())) thing.play();
  }

  /** The description, its tail at the thing. */
  function describe({ at: [cx, cy] }) {
    bubble.style.translate = `${cx - 210}px ${Math.max(0, cy - 68)}px`;
    for (const animation of running) animation.cancel();
    running = [bubble.animate([{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' })];
  }
  const hush = () => {
    for (const animation of running) animation.cancel();
    running = [bubble.animate([{ opacity: 0 }], { duration: 160, fill: 'forwards' })];
  };
  const thingAt = (point) => THINGS.find(({ at: [cx, cy], reach }) => Math.hypot(point.x - cx, point.y - cy) < reach) ?? null;
  const inside = ({ x: px, y: py }) => px > 70 && px < 250 && py > 28 && py < 172;

  onEnd(signal, () => {
    layer.remove();
    for (const animation of running) animation.cancel();
    finger.style.removeProperty('translate');
    bubble.style.removeProperty('translate');
    svg.style.removeProperty('cursor');
  });

  function follow(point) {
    const there = inside(point);
    svg.style.cursor = there ? 'none' : '';
    x.target = there ? clamp(point.x, 74, 246) : REST.x;
    y.target = there ? clamp(point.y, 32, 168) : REST.y;
    wake();
    return there;
  }

  return {
    move(point) {
      const thing = follow(point) ? thingAt(point) : null;
      if (thing && thing !== on) touch(thing, 0);
      on = thing;
    },
    down(point) {
      if (!follow(point)) return;
      if (!by.hand) unlock();
      audible = !by.hand;
      press.jump(1);
      press.target = 0;
      wake();
      const thing = thingAt(point);
      if (!thing) {
        hush();
        if (point.y > hill(point.x)) hum(98);
        return;
      }
      touch(thing, 1);
      const now = performance.now();
      if (last.name === thing.name && now - last.time < 420) describe(thing);
      last = { name: thing.name, time: now };
    },
    /** Touches the next thing in the painting and reads its description. */
    act() {
      const thing = THINGS[(THINGS.findIndex(({ name }) => name === last.name) + 1) % THINGS.length];
      follow({ x: thing.at[0], y: thing.at[1] });
      unlock();
      audible = true;
      press.jump(1);
      press.target = 0;
      touch(thing, 1);
      describe(thing);
      last = { name: thing.name, time: 0 };
    },
    up() {
      // An iPhone lets a page sound only from the end of a touch on.
      if (by.finger && audible) unlock();
    },
    reach: (point) => (inside(point) ? 'surface' : undefined),
    /** The drawn finger, over everything there is to touch. */
    hint() {
      const [tree, sun, birds] = THINGS.map(({ at: [px, py] }) => ({ x: px, y: py }));
      const from = { x: x.value, y: y.value };
      return { path: from.x < birds.x ? [from, birds, sun] : [from, birds, tree] };
    },
    leave() {
      on = null;
      audible = false;
      x.target = REST.x;
      y.target = REST.y;
      svg.style.removeProperty('cursor');
      wake();
    },
  };
}
