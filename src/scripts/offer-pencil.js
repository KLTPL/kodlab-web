// Take the pencil: once the Oferta line is drawn (offer-art.js), the pencil that drew it comes to the pointer, and the
// slide is the visitor's to draw on. It goes back to the end of its line when the pointer rests or leaves. What is drawn
// stays for as long as the page stands, or until the slide changes size.
// With a mouse only: a finger scrolls. Not with reduced motion. Styles: src/styles/site-offer-art.css.

import { isSeen } from './arrivals.js';
import { calm, desktop, loop, onEnd, whileBuilt } from './motion/live.js';
import { Spring } from './motion/spring.js';

/** A pointer still for this many ms lets the pencil go home. */
const IDLE = 2600;
/** The pencil hangs this many px over the slide while it does not draw. */
const HOVER = 9;
const NS = 'http://www.w3.org/2000/svg';

export function mountOfferPencil(section) {
  const pencil = section.querySelector('.offer-art .pencil');
  whileBuilt((live) => lend(live, section, pencil));
}

function lend(live, section, pencil) {
  const sheet = document.createElementNS(NS, 'g');
  sheet.setAttribute('class', 'drawn');
  pencil.before(sheet);
  let home = null; // where the pencil rests, while it is with the visitor
  let hand = null; // the pointer, in the slide's px
  let stroke = null;
  let moved = 0;
  // The way to the hand and back: an offset that springs to nothing, so that once it is there it is stuck to the hand.
  const [dx, dy] = [new Spring({ response: 0.42, damping: 0.86 }), new Spring({ response: 0.42, damping: 0.86 })];
  const lift = new Spring({ response: 0.2, damping: 1 });

  /** The pencil's own place, as offer-art.js left it. */
  function read() {
    const [, x, y, scale] = pencil.getAttribute('transform').match(/translate\(([-\d.e]+) ([-\d.e]+)\) scale\(([-\d.e]+)\)/).map(Number);
    return { x, y, scale };
  }
  function put({ x, y }, scale, up) {
    pencil.setAttribute('transform', `translate(${x.toFixed(2)} ${(y - up).toFixed(2)}) scale(${scale.toFixed(4)})`);
  }
  const place = () => ({ x: hand.x + dx.value, y: hand.y + dy.value });

  /** Heads for (x, y) from wherever the pencil is. */
  function head(from, to) {
    dx.jump(from.x - to.x);
    dy.jump(from.y - to.y);
    dx.target = 0;
    dy.target = 0;
  }

  const wake = loop(live, (dt, now) => {
    if (!home) return false;
    for (const spring of [dx, dy, lift]) spring.step(dt);
    if (!hand.leaving && !stroke && (!hand.here || now - moved > IDLE)) {
      head(place(), home);
      Object.assign(hand, home, { leaving: true });
      section.classList.remove('has-pencil');
    }
    lift.target = stroke || hand.leaving ? 0 : HOVER;
    put(place(), home.scale * (1 + lift.value * 0.006), lift.value);
    if (!hand.leaving || ![dx, dy, lift].every((spring) => spring.resting(0.1))) return true;
    goHome();
    return false;
  });

  /** Lets go of the pencil, at the end of its line. */
  function goHome() {
    if (!home) return;
    put(home, home.scale, 0);
    home = null;
    stroke = null;
    section.classList.remove('has-pencil');
  }

  /** The pencil comes to the pointer, or stays with it. Returns whether it is there to be used. */
  function follow({ clientX, clientY }) {
    const box = section.getBoundingClientRect();
    const at = { x: clientX - box.left, y: clientY - box.top };
    moved = performance.now();
    if (!home && !(desktop.matches && !calm.matches && isSeen(section))) return false;
    if (!home || hand.leaving) {
      home ??= read();
      head(hand?.leaving ? place() : home, at);
      hand = { ...at, here: true, leaving: false };
      section.classList.add('has-pencil');
    } else Object.assign(hand, at, { here: true });
    wake();
    return true;
  }

  /** Takes the line on to a point, in curves between the middles of the ways, so it has no corners. */
  function draw(x, y) {
    const { last } = stroke;
    if (last && Math.hypot(x - last.x, y - last.y) < 2) return;
    if (last) {
      stroke.d += `Q${last.x.toFixed(1)} ${last.y.toFixed(1)} ${((last.x + x) / 2).toFixed(1)} ${((last.y + y) / 2).toFixed(1)}`;
      stroke.path.setAttribute('d', `${stroke.d}L${x.toFixed(1)} ${y.toFixed(1)}`);
    } else {
      stroke.d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      stroke.path.setAttribute('d', `${stroke.d}l0.01 0`);
    }
    stroke.last = { x, y };
  }

  const on = (type, listener) => section.addEventListener(type, listener, { signal: live });
  on('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !follow(event) || !stroke) return;
    const box = section.getBoundingClientRect();
    for (const { clientX, clientY } of event.getCoalescedEvents()) draw(clientX - box.left, clientY - box.top);
  });
  on('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button || event.target.closest('a, button') || !follow(event)) return;
    event.preventDefault();
    section.setPointerCapture(event.pointerId);
    stroke = { path: document.createElementNS(NS, 'path'), d: '', last: null };
    sheet.append(stroke.path);
    draw(hand.x, hand.y);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, () => { stroke = null; });
  on('pointerleave', () => { if (hand) hand.here = false; });

  // A new size lays the slide out anew (offer-art.js), the pencil's place with it.
  let width = 0;
  const observer = new ResizeObserver(([{ contentRect }]) => {
    if (width && contentRect.width !== width) {
      home = null;
      hand = null;
      stroke = null;
      section.classList.remove('has-pencil');
      sheet.replaceChildren();
    }
    width = contentRect.width;
  });
  observer.observe(section);

  onEnd(live, () => {
    observer.disconnect();
    goHome();
    sheet.remove();
  });
}
