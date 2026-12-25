// Take the pencil: once the Oferta line is drawn (offer-art.js), the pencil that drew it is the visitor's, and so is the
// slide, to draw on. It comes to a mouse by itself; a finger takes it from the end of its line (offer-finger.js). Left alone,
// it goes back there. What is drawn stays for as long as the page stands, until the slide changes size or the visitor clears
// it (offer-clear.js).
// Not with reduced motion. Styles: src/styles/site-offer-art.css.

import { isSeen } from './arrivals.js';
import { calm, desktop, loop, onEnd, whileBuilt } from './motion/live.js';
import { Spring } from './motion/spring.js';
import { clearButton, unDraw } from './offer-clear.js';
import { withFinger } from './offer-finger.js';

/** A pointer still for this many ms lets the pencil go home. */
const IDLE = 2600;
/** The pencil hangs this many px over the slide while it does not draw. */
const HOVER = 9;
/** A tap on the paper: it is up for this many ms. */
const KNOCK = 110;
const NS = 'http://www.w3.org/2000/svg';

export function mountOfferPencil(section) {
  whileBuilt((live) => {
    const pencil = lend(live, section);
    withMouse(live, section, pencil);
    withFinger(live, section, pencil);
  });
}

/** The pencil for a hand to use. Places are { x, y } in the slide's px. */
function lend(live, section) {
  const node = section.querySelector('.offer-art .pencil');
  const sheet = document.createElementNS(NS, 'g');
  sheet.setAttribute('class', 'drawn');
  node.before(sheet);
  const button = clearButton(live, section, () => {
    button.hidden = true;
    unDraw(live, [...sheet.children]);
    if (hand) hand.here = false;
  });
  let home = null; // where the pencil rests, while it is with the visitor
  let hand = null; // where the hand holds it
  let stroke = null;
  let moved = 0;
  // The way to the hand and back: an offset that springs to nothing, so that once it is there it is stuck to the hand.
  const [dx, dy] = [new Spring({ response: 0.42, damping: 0.86 }), new Spring({ response: 0.42, damping: 0.86 })];
  const lift = new Spring({ response: 0.2, damping: 1 });

  /** The pencil's own place, as offer-art.js left it. */
  function read() {
    const [, x, y, scale] = node.getAttribute('transform').match(/translate\(([-\d.e]+) ([-\d.e]+)\) scale\(([-\d.e]+)\)/).map(Number);
    return { x, y, scale };
  }
  function put({ x, y }, scale, up) {
    node.setAttribute('transform', `translate(${x.toFixed(2)} ${(y - up).toFixed(2)}) scale(${scale.toFixed(4)})`);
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
    if (!hand.leaving && !stroke && (!hand.here || now - moved > hand.patience)) {
      head(place(), home);
      Object.assign(hand, home, { leaving: true });
      section.classList.remove('has-pencil');
    }
    lift.target = stroke || (hand.leaving && !(now < hand.up)) ? 0 : HOVER;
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

  /** Takes the line on to a point, in curves between the middles of the ways, so it has no corners. */
  function draw({ x, y }) {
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

  // A new size lays the slide out anew (offer-art.js), the pencil's place with it.
  let size = '';
  const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    // To the px: a pinch changes a phone's measured height by a hair (screen-height.js).
    const now = `${Math.round(width)} ${Math.round(height)}`;
    if (size && now !== size) {
      home = null;
      hand = null;
      stroke = null;
      section.classList.remove('has-pencil');
      sheet.replaceChildren();
      button.hidden = true;
    }
    size = now;
  });
  observer.observe(section);

  onEnd(live, () => {
    observer.disconnect();
    goHome();
    sheet.remove();
  });

  return {
    /** Whether it is with the visitor. */
    get isOut() { return Boolean(home) && !hand.leaving; },
    /** Where its tip is, and its size. */
    get tip() { return home ? { ...place(), scale: home.scale } : read(); },
    /** It flies to a hand at `at`, and waits there for `patience` ms once the hand is still. With `paper`, the slide is
        for drawing on from now on, not for reading. */
    come({ x, y }, patience = IDLE, paper = true) {
      home ??= read();
      head(hand ? place() : home, { x, y });
      hand = { x, y, patience, here: true, leaving: false };
      moved = performance.now();
      section.classList.toggle('has-pencil', paper);
      wake();
    },
    /** The hand that has it moves to `at`. */
    move(at) {
      Object.assign(hand, at, { here: true });
      moved = performance.now();
      wake();
    },
    /** It taps on the paper where it rests, unless it is with someone. */
    knock() {
      if (home) return;
      home = read();
      hand = { ...home, leaving: true, up: performance.now() + KNOCK };
      wake();
    },
    /** The hand is gone. */
    leave() {
      if (hand) hand.here = false;
    },
    /** A line begins at `at`. */
    press(at) {
      stroke = { path: document.createElementNS(NS, 'path'), d: '', last: null };
      sheet.append(stroke.path);
      draw(at);
    },
    /** It goes on to `at`, if there is one. */
    draw(at) {
      if (stroke) draw(at);
    },
    /** The line ends, and stays, or is taken back. */
    release(keep = true) {
      if (!stroke) return;
      if (keep) button.hidden = false;
      else stroke.path.remove();
      stroke = null;
    },
  };
}

function withMouse(live, section, pencil) {
  const place = ({ clientX, clientY }) => {
    const box = section.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };
  /** The pencil comes to the pointer, or stays with it. Returns whether it is there to be used. */
  function follow(event) {
    if (event.pointerType !== 'mouse') return false;
    if (pencil.isOut) pencil.move(place(event));
    else if (desktop.matches && !calm.matches && isSeen(section)) pencil.come(place(event));
    return pencil.isOut;
  }
  const on = (type, listener) => section.addEventListener(type, listener, { signal: live });
  on('pointermove', (event) => {
    if (follow(event)) for (const each of event.getCoalescedEvents()) pencil.draw(place(each));
  });
  on('pointerdown', (event) => {
    if (event.button || event.target.closest('a, button') || !follow(event)) return;
    event.preventDefault();
    section.setPointerCapture(event.pointerId);
    pencil.press(place(event));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, ({ pointerType }) => { if (pointerType === 'mouse') pencil.release(); });
  on('pointerleave', ({ pointerType }) => { if (pointerType === 'mouse') pencil.leave(); });
}
