// The name between the raw page (Times, small) and the poster (Archivo, giant), letter by letter: each one grows, loses
// its serifs and swells into its place. The outlines are matched point by point beforehand (extract-glyphs.py) and drawn
// on a canvas over the page. The build ends with it (build.js); played backwards, it takes the poster apart (undo.js).

import { cubicBezier } from '../curves.js';
import { ms } from '../effects.js';
import { fitCanvas } from '../motion/gl.js';
import { add, clamp, loop, mix, onEnd } from '../motion/live.js';
import glyphs from './glyphs.json';
import { readWordmark } from './read.js';

/** One letter's way, and the beat between two letters. */
const LENGTH = 2650;
const STAGGER = 62;
/** The way back is familiar by then, and quicker. */
const BACK = 0.72;
/** It gathers way slowly, and has a long, soft landing. */
const TRAVEL = cubicBezier(0.42, 0, 0.3, 1);
/** Between a linear growth (1), sudden at the small end, and an even zoom (towards 0), sudden at the big one. */
const GROWTH = 0.4;
/** The serifs go once the letter is big enough to show them: the shape sets off this much later than the letter. */
const LATER = 0.14;
const SHAPE = cubicBezier(0.5, 0, 0.3, 1);
const { serif, archivo } = glyphs;

/** Where the raw name's letters stand: the first one's left edge, their baseline and their size, on screen. */
export function readRaw() {
  const h1 = document.querySelector('.wordmark');
  const marker = document.createElement('i');
  marker.style.cssText = 'display: inline-block; inline-size: 0; block-size: 0; vertical-align: baseline';
  h1.prepend(marker);
  const { left, bottom } = marker.getBoundingClientRect();
  marker.remove();
  return { left, baseline: bottom, size: parseFloat(getComputedStyle(h1).fontSize) };
}

/**
 * Plays the letters from `raw` (a readRaw()) to `mark` (a readWordmark()), or the other way with `back`. They cover the
 * page's own name, which stays hidden until they have landed on it. Resolves then, or when the signal ends. `uncover(y)`
 * is told, with each frame, how far down the screen the letters reach.
 */
export function flyLetters(signal, { raw, mark = readWordmark(), back = false, uncover = () => {} }) {
  const run = new AbortController();
  const live = AbortSignal.any([signal, run.signal]);
  const canvas = add(live, document.body, 'canvas', 'flying-letters');
  const density = fitCanvas(canvas, innerWidth, innerHeight);
  const context = canvas.getContext('2d');
  // On phones the name stands on its side: the letters swing round as they grow.
  const angle = mark.turned ? -Math.PI / 2 : 0;
  const place = (x) => (mark.turned
    ? { x: mark.box.left + mark.baseline, y: mark.box.bottom - x } : { x: mark.box.left + x, y: mark.box.top + mark.baseline });
  let pen = raw.left;
  const letters = mark.letters.map(({ char, x }) => {
    const letter = { shape: serif.letters[char], small: { x: pen, y: raw.baseline }, big: place(x) };
    pen += (letter.shape.width / serif.upm) * raw.size;
    return letter;
  });
  const [length, stagger] = [ms(LENGTH), ms(STAGGER)].map((time) => time * (back ? BACK : 1));
  const total = length + (letters.length - 1) * stagger;
  let time = 0;

  /** A letter's size at `t` of its way, and how far along it is between its two places. */
  function growth(t) {
    const size = mix(raw.size ** GROWTH, mark.size ** GROWTH, t) ** (1 / GROWTH);
    return { size, along: (size - raw.size) / (mark.size - raw.size) };
  }

  function draw() {
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, innerWidth, innerHeight);
    context.fillStyle = '#000';
    let foot = 0;
    for (const [index, { shape, small, big }] of letters.entries()) {
      // Growing, the last letter leaves first; shrinking, the first one does: so none crosses another.
      const order = back ? index : letters.length - 1 - index;
      const done = clamp((time - order * stagger) / length, 0, 1);
      const p = back ? 1 - done : done;
      const { size, along } = growth(TRAVEL(p));
      const form = SHAPE((p - LATER) / (1 - LATER));
      const [a, b] = [(size / serif.upm) * (1 - form), (size / archivo.upm) * form];
      const y0 = mix(small.y, big.y, along);
      foot = Math.max(foot, y0);
      context.save();
      context.translate(mix(small.x, big.x, along), y0);
      context.rotate(angle * along);
      context.beginPath();
      for (const [ring, contour] of shape.from.entries()) {
        const goal = shape.to[ring];
        for (let i = 0; i < contour.length; i += 2) {
          const [x, y] = [contour[i] * a + goal[i] * b, -(contour[i + 1] * a + goal[i + 1] * b)];
          if (i) context.lineTo(x, y);
          else context.moveTo(x, y);
        }
        context.closePath();
      }
      context.fill('evenodd');
      context.restore();
    }
    uncover(foot);
  }

  mark.h1.style.opacity = '0';
  onEnd(live, () => mark.h1.style.removeProperty('opacity'));
  draw();
  return new Promise((resolve) => {
    onEnd(live, resolve);
    loop(live, (dt) => {
      time += dt * 1000;
      draw();
      if (time < total) return true;
      run.abort();
      return false;
    })();
  });
}
