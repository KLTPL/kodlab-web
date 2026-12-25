// The line under the address on Kontakt is a string, and the letters stand on it. The pointer takes them along, up or
// down, against a growing pull; the moment it turns back, slips off or stops, they are let go, and the string rings:
// one or two soft waves, slow enough to follow. A press pulls it too, and so does the stamp's hit (../contact.js). A finger
// has hold of the letters until it is lifted, or has pulled so far that they slip off, onto the next line if it comes to one.
// The shape is a sum of a few sines, each on a spring of its own, so it never has a corner and any two movements blend.
// With every string still, the page's own address shows; the copies of its letters are there only while they move.

import { add, clamp, loop, onEnd } from '../motion/live.js';
import { Spring } from '../motion/spring.js';
import { copyLetter, readLetters } from './letters.js';

const MODES = 7;
const POINTS = 64;
const PITCH = 2.3; // Hz of the whole line's swing
const RING = 2.6; // how fast it dies away, per second; the shorter the wave, the sooner
/** How far it can be pulled, how far the pointer has to go for it to slip off, and the line's place under the letters:
    all in letter sizes. */
const [DEEP, SLIP, DROP] = [0.3, 0.62, 0.075];
/** The same for a finger, which hides what it holds; and how far a press alone pulls, as a share of that. */
const [FINGER_DEEP, FINGER_SLIP, PRESS] = [0.32, 0.95, 0.42];
const TURN = 4; // px back is a turn, not a trembling hand
const STILL = 260; // ms without a move, and it is let go
const BARRED = 420; // ms before a line that has just been let go can be caught again
const FOLLOW = { response: 0.12, damping: 1 };

export function makeStrings(signal, section) {
  const email = section.querySelector('.email');
  const layer = add(signal, section, 'div', 'strings');
  let lines = [];
  let laid = null;
  let word = null; // said in the address's place (copy.js)

  /** Reads the address off the page and strings it anew. */
  function lay() {
    const origin = section.getBoundingClientRect();
    // Not while the slide hangs on the poster wall, scaled down.
    if (Math.abs(origin.width - section.offsetWidth) > 1) return;
    laid?.abort();
    laid = new AbortController();
    held = null;
    const run = AbortSignal.any([signal, laid.signal]);
    const rows = new Map();
    for (const letter of readLetters(email)) {
      const row = Math.round(letter.baseline / 10);
      rows.set(row, [...(rows.get(row) ?? []), letter]);
    }
    lines = [...rows.values()].map((letters) => {
      const { size, baseline } = letters[0];
      const [left, right] = [letters[0].box.left - origin.left, letters.at(-1).box.right - origin.left];
      const svg = add(run, layer, 'svg');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('stroke-width', Math.max(2, size * 0.022).toFixed(1));
      svg.append(path);
      const line = { left, right, y: baseline - origin.top + size * DROP, size, path, modes: Array.from({ length: MODES }, () => new Spring()) };
      line.riders = letters.map((letter) => ride(run, line, letter, origin));
      free(line);
      draw(line);
      return line;
    });
    section.classList.add('has-strings');
    rest();
  }

  /** Puts a copy of a letter on a line. */
  function ride(run, line, letter, origin) {
    const { node, face } = copyLetter(run, layer, origin, letter, line.size * DROP);
    return { node, face, at: (letter.box.left + letter.box.width / 2 - origin.left - line.left) / (line.right - line.left) };
  }

  /** The sines that make a line pulled by `depth` px at `at`, 0 to 1 along it. */
  function pulled(at, depth) {
    const parts = Array.from({ length: MODES }, (_, i) => Math.sin((i + 1) * Math.PI * at) / (i + 1) ** 2);
    const height = parts.reduce((sum, part, i) => sum + part * Math.sin((i + 1) * Math.PI * at), 0);
    return parts.map((part) => (part * depth) / height);
  }

  function hold(line, at, depth) {
    const parts = pulled(clamp(at, 0.04, 0.96), depth);
    line.modes.forEach((mode, i) => Object.assign(mode, FOLLOW, { target: parts[i] }));
    wake();
  }

  /** Lets a line ring. */
  function free(line) {
    line.modes.forEach((mode, i) => {
      const pitch = PITCH * (i + 1);
      Object.assign(mode, { response: 1 / pitch, damping: (RING + 0.9 * ((i + 1) ** 2 - 1)) / (2 * Math.PI * pitch), target: 0 });
    });
    wake();
  }

  /** Hits a line, from rest or not: the wave runs out from where it was hit. `strength` -1 to 1, up or down. */
  function strike(line, at, strength) {
    free(line);
    const parts = pulled(clamp(at, 0.04, 0.96), strength * DEEP * line.size);
    line.modes.forEach((mode, i) => { mode.velocity += 2 * Math.PI * PITCH * (i + 1) * parts[i]; });
  }

  function draw(line) {
    const { left, right, y, path, modes, riders } = line;
    const width = right - left;
    const height = (at) => modes.reduce((sum, { value }, i) => sum + value * Math.sin((i + 1) * Math.PI * at), 0);
    let d = '';
    for (let i = 0; i <= POINTS; i += 1) d += `${i ? 'L' : 'M'}${(left + (width * i) / POINTS).toFixed(1)} ${(y + height(i / POINTS)).toFixed(2)}`;
    path.setAttribute('d', d);
    for (const { node, at } of word?.line === line ? [...riders, ...word.riders] : riders) {
      const slope = modes.reduce((sum, { value }, i) => sum + value * (i + 1) * Math.PI * Math.cos((i + 1) * Math.PI * at), 0) / width;
      node.style.translate = `0 ${height(at).toFixed(2)}px`;
      node.style.rotate = `${Math.atan(slope).toFixed(4)}rad`;
    }
  }

  /** Whether every line is still. Then the page's own letters show, unless a word stands in their place. */
  function rest() {
    const still = !held && lines.every(({ modes }) => modes.every((mode) => mode.target === 0 && mode.resting(0.15)));
    if (still) for (const { modes } of lines) for (const mode of modes) mode.jump(0);
    section.classList.toggle('is-ringing', !still || Boolean(word));
    return still;
  }

  let held = null; // { line, at, from, way, far, moved } while the pointer has a line
  let barred = 0;
  const wake = loop(signal, (dt, now) => {
    if (held && !held.pressed && now - held.moved > STILL) letGo();
    for (const line of lines) {
      for (const mode of line.modes) mode.step(dt);
      draw(line);
    }
    return !rest();
  });

  function letGo() {
    const { line } = held;
    held = null;
    barred = performance.now() + BARRED;
    free(line);
  }

  const place = ({ clientX, clientY }) => {
    const box = section.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };
  const along = (line, x) => (x - line.left) / (line.right - line.left);
  const over = (line, { x, y }) => x > line.left && x < line.right && y > line.y - line.size * 0.86 && y < line.y + 10;

  let last = null;
  function move(event) {
    if (event.pointerType !== 'mouse' || held?.pressed) return;
    const now = place(event);
    const time = performance.now();
    if (held) {
      const { line } = held;
      const depth = held.way * (now.y - held.from);
      held.far = Math.max(held.far, depth);
      held.moved = time;
      if (!over(line, now) || depth < held.far - Math.max(TURN, held.far * 0.1) || depth > SLIP * line.size) letGo();
      else {
        const most = DEEP * line.size;
        hold(line, along(line, now.x), held.way * most * Math.tanh(Math.max(0, depth) / (most * 1.5)));
      }
    } else if (last && time > barred) {
      for (const line of lines) {
        const way = Math.sign(now.y - last.y);
        if (over(line, now) && way) held = { line, way, from: last.y, far: 0, moved: time };
        // Past the whole line between two reports of the pointer.
        else if (way * (now.y - line.y) > 0 && way * (last.y - line.y + line.size * 0.86) < 0 && now.x > line.left && now.x < line.right) strike(line, along(line, now.x), way * 0.8);
      }
      if (held) held.from = clamp(held.from, held.line.y - held.line.size * 0.86, held.line.y + 10);
    }
    last = now;
  }
  section.addEventListener('pointermove', move, { signal, passive: true });
  section.addEventListener('pointerleave', () => {
    last = null;
    if (held && !held.pressed) letGo();
  }, { signal });
  addEventListener('scroll', () => { last = null; }, { signal, passive: true, capture: true });

  const observer = new ResizeObserver(lay);
  observer.observe(email);
  onEnd(signal, () => {
    observer.disconnect();
    section.classList.remove('has-strings', 'is-ringing');
  });

  return {
    /** Strings the address now, if it could not be read before. */
    fit: () => { if (!lines.length) lay(); },
    /** Hits every line, `at` 0 to 1 along it, `strength` -1 to 1. */
    strike: (at, strength) => lines.forEach((line) => strike(line, at, strength)),
    /** A press on the address: the letters give. `pull(event)` takes them along with a finger, until `release()`. */
    press(event) {
      const now = place(event);
      let line = lines.find(({ y }) => now.y < y + 12) ?? lines.at(-1);
      // Where the finger was when it took the line, and how far the line was pulled by then.
      let [from, given] = [now.y, PRESS];
      /** The line gives less and less the further the finger goes. */
      const take = ({ x, y }) => {
        const most = FINGER_DEEP * line.size;
        held = { line, pressed: true };
        hold(line, along(line, x), most * Math.tanh((y - from) / (1.5 * most) + Math.atanh(given)));
      };
      if (line) take(now);
      return {
        pull(move) {
          const at = place(move);
          if (held && Math.abs(at.y - from) > FINGER_SLIP * line.size) letGo();
          if (!held) {
            // The line it has just slipped off has to ring first.
            const next = lines.find((other) => over(other, at) && (other !== line || performance.now() > barred));
            if (!next) return;
            [line, from, given] = [next, at.y, 0];
          }
          take(at);
        },
        release() { if (held?.pressed) letGo(); },
      };
    },
    /** The letters of the address, first to last. */
    faces: () => lines.flatMap(({ riders }) => riders.map(({ face }) => face)),
    /** Stands a word, given by its letters on screen, on the last line in the address's place. Returns its letters. */
    say(run, letters) {
      const line = lines.at(-1);
      const origin = section.getBoundingClientRect();
      word = { line, riders: letters.map((letter) => ride(run, line, { ...letter, baseline: origin.top + line.y - line.size * DROP }, origin)) };
      onEnd(run, () => {
        word = null;
        rest();
      });
      draw(line);
      rest();
      return word.riders.map(({ face }) => face);
    },
  };
}
