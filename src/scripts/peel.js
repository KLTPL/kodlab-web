// The design is a sticker on the raw page. At the end of the page its bottom right corner has come loose: pull it and the
// whole thing folds over and comes off, with the raw page under it. Let go early and it falls back. A click peels it off
// by itself, and so does the footer's "Pokaż bez CSS" (undo.js), which is also the way for the keyboard.
// The corner C is taken to P, so the fold runs through the middle of CP at a right angle to it. What lies beyond the fold
// is bare; its mirror image is the sticker's back. Everything follows from where P is, and P is on two springs.
// Nothing is painted while it folds: two boxes turn with the fold and cut off what is on the wrong side of it, and what
// is in them turns back. With reduced motion there is no corner. Styles: src/styles/site-peel.css.

import { unbuild } from './build.js';
import { add, calm, clamp, loop, scroller, whileBuilt } from './motion/live.js';
import { Spring } from './motion/spring.js';
import { keepStill } from './motion/touch.js';

/** How far the loose corner stands off by itself, and under the pointer, in px. */
const REST = { x: 74, y: 60 };
const HOVER = { x: 118, y: 96 };
/** Let go where the fold would come this far across, and the rest comes off by itself. */
const ENOUGH = 0.21;
/** The raw page, taken as it was sent, before any script changes it. Fetched again, it could come late and hold up the peel. */
const SENT = document.body.cloneNode(true);
for (const extra of SENT.querySelectorAll('script, style, link, noscript, .sr-only')) extra.remove();
SENT.querySelector('#strona').removeAttribute('hidden');

let peel = null;

/** Peels the whole design off, from the corner. The page is raw at the end. */
export const peelOff = () => peel();

export function mountPeel() {
  whileBuilt((live) => { if (!calm.matches) create(live); });
}

function create(live) {
  const layer = add(live, document.body, 'div', 'peel');
  layer.innerHTML = `<div class="peel-far"><div class="peel-raw"></div><div class="peel-shade"></div></div>
    <div class="peel-near"><div class="peel-back"><div class="peel-curl"></div></div></div>
    <div class="peel-corner"></div>`;
  const [far, near, corner] = layer.children;
  const [raw, shade] = far.children;
  const [back] = near.children;
  const [curl] = back.children;
  raw.inert = true; // its links and its button are only a picture here

  const [px, py] = [0, 0].map(() => new Spring({ response: 0.42, damping: 0.72 })); // P, from the corner
  let state = 'flat'; // flat, loose (at the end of the page), held or leaving
  let hover = false;
  let grab = null;
  let size = { w: 0, h: 0, reach: 0 };

  function draw() {
    const lift = Math.hypot(px.value, py.value);
    layer.classList.toggle('is-flat', lift < 1.5);
    if (lift < 1.5) return;
    // Where the fold is, and which way it faces: from P back to the corner.
    const [mx, my] = [size.w + px.value / 2, size.h + py.value / 2];
    const turn = Math.atan2(-py.value, -px.value);
    const { reach } = size;
    const fold = `translate(${mx.toFixed(2)}px, ${my.toFixed(2)}px) rotate(${turn.toFixed(5)}rad)`;
    const unfold = `rotate(${(-turn).toFixed(5)}rad) translate(${(-mx).toFixed(2)}px, ${(-my).toFixed(2)}px)`;
    far.style.transform = `${fold} translate(0, ${-reach}px)`;
    raw.style.transform = `translate(0, ${reach}px) ${unfold}`;
    near.style.transform = `${fold} translate(${-reach}px, ${-reach}px)`;
    back.style.transform = `translate(${reach}px, ${reach}px) scaleX(-1) ${unfold}`;
    // The paper bends less sharply the further it is lifted.
    shade.style.transform = `scaleX(${Math.min(1, lift / 225).toFixed(4)})`;
    curl.style.transform = `${fold} translate(0, ${-reach}px) scaleX(${Math.min(1, lift / 420).toFixed(4)})`;
  }

  /** Whether the fold has passed the far corner, and nothing of the design is left. */
  const gone = () => {
    const lift = Math.hypot(px.value, py.value);
    return (size.w * -px.value + size.h * -py.value) / lift <= lift / 2;
  };

  const wake = loop(live, (dt) => {
    if (state === 'held') {
      px.jump(grab.x);
      py.jump(grab.y);
    } else for (const spring of [px, py]) spring.step(dt);
    draw();
    if (state === 'leaving' && gone()) {
      unbuild();
      return false;
    }
    return state === 'held' || state === 'leaving' || ![px, py].every((spring) => spring.resting(0.1));
  });

  function measure() {
    const [w, h] = [document.documentElement.clientWidth, innerHeight];
    if (w === size.w && h === size.h) return;
    size = { w, h, reach: Math.ceil(Math.hypot(w, h)) };
    layer.style.setProperty('--reach', `${size.reach}px`);
  }

  /** Loose at the end of the page, flat anywhere else. */
  function aim() {
    if (state === 'held' || state === 'leaving') return;
    const box = scroller();
    const end = box.scrollTop + box.clientHeight >= box.scrollHeight - 3;
    state = end ? 'loose' : 'flat';
    corner.hidden = !end;
    if (end) layRaw();
    const to = end ? (hover ? HOVER : REST) : { x: 0, y: 0 };
    for (const [spring, target] of [[px, -to.x], [py, -to.y]]) {
      Object.assign(spring, end ? { response: 0.42, damping: 0.62 } : { response: 0.22, damping: 1 });
      spring.target = target;
    }
    measure();
    wake();
  }

  /**
   * The end of the page may lie on a fraction of a pixel. Resting there, Firefox rounds the lines of the raw page under
   * the sticker by that fraction, and some would jump a pixel as the real one takes over.
   */
  function restWhole() {
    const box = scroller();
    if (state === 'loose' && box.scrollTop % 1) box.scrollTo({ top: Math.floor(box.scrollTop), behavior: 'instant' });
  }

  /** The raw page, under the sticker: in a shadow tree, where the site's styles do not reach it. */
  function layRaw() {
    if (raw.shadowRoot) return;
    const tree = raw.attachShadow({ mode: 'open' });
    tree.innerHTML = '<style>:host { all: initial; } :host > div { margin: 8px; }</style><div></div>';
    tree.querySelector('div').append(...SENT.cloneNode(true).childNodes);
  }

  function leave(vx = 0, vy = 0) {
    if (state === 'leaving') return;
    state = 'leaving';
    corner.hidden = true;
    layRaw();
    measure();
    // On along the way it was going, and a little past the far corner.
    const lift = Math.max(1, Math.hypot(px.value, py.value));
    const way = lift > 160 ? [px.value / lift, py.value / lift] : [-0.83, -0.56];
    const far = 2.15 * (size.w * -way[0] + size.h * -way[1]);
    for (const [spring, target, velocity] of [[px, way[0] * far, vx], [py, way[1] * far, vy]]) {
      Object.assign(spring, { response: 1.35, damping: 1, target, velocity });
    }
    wake();
  }

  function hold(event) {
    if (event.button || state !== 'loose') return;
    event.preventDefault();
    corner.setPointerCapture(event.pointerId);
    measure();
    state = 'held';
    layer.classList.add('is-held');
    // The corner stays as far from the pointer as it was when it was taken.
    const off = { x: size.w + px.value - event.clientX, y: size.h + py.value - event.clientY };
    const read = ({ clientX, clientY, timeStamp }) => ({ x: Math.min(-1, clientX + off.x - size.w), y: Math.min(-1, clientY + off.y - size.h), t: timeStamp });
    grab = read(event);
    let trail = [grab];
    const held = new AbortController();
    const until = { signal: AbortSignal.any([live, held.signal]) };
    corner.addEventListener('pointermove', (move) => {
      grab = read(move);
      trail = [...trail.slice(-6), grab];
    }, until);
    const release = (end) => {
      held.abort();
      layer.classList.remove('is-held');
      const recent = trail.filter(({ t }) => end.timeStamp - t < 90);
      const time = Math.max(16, grab.t - (recent[0] ?? grab).t) / 1000;
      const [vx, vy] = recent.length > 1 ? [(grab.x - recent[0].x) / time, (grab.y - recent[0].y) / time] : [0, 0];
      const click = Math.hypot(end.clientX - event.clientX, end.clientY - event.clientY) < 6;
      // Where the pull was heading, not only where it stopped.
      const reached = Math.hypot(grab.x + vx * 0.25, grab.y + vy * 0.25) / 2 / Math.hypot(size.w, size.h);
      state = 'loose';
      if (end.type === 'pointerup' && (click || reached > ENOUGH)) leave(vx, vy);
      else {
        px.velocity = clamp(vx, -4000, 4000);
        py.velocity = clamp(vy, -4000, 4000);
        aim();
      }
    };
    corner.addEventListener('pointerup', release, until);
    corner.addEventListener('pointercancel', release, until);
    wake();
  }

  corner.addEventListener('pointerenter', () => { hover = true; aim(); });
  corner.addEventListener('pointerleave', () => { hover = false; aim(); });
  corner.addEventListener('pointerdown', hold);
  keepStill(live, corner);
  addEventListener('scroll', aim, { capture: true, passive: true, signal: live });
  addEventListener('scrollend', restWhole, { capture: true, signal: live });
  addEventListener('resize', aim, { signal: live });
  peel = leave;
  draw();
  aim();
}
