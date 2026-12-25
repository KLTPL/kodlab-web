// The red pen's mark for a flight, as at school, beside the place the plane comes back to: written stroke by stroke, and the
// best one is circled. Screen readers are told it in words.

import { add } from '../motion/live.js';

/** The strokes of each mark, on a box 64 wide and 100 tall; a plus is narrower. */
const STROKES = {
  1: ['M10 34 L38 8 L35 96'],
  2: ['M8 30 C10 4 56 0 55 30 C54 54 26 68 8 93 C25 88 43 90 60 93'],
  3: ['M9 20 C18 2 56 4 52 28 C50 42 36 47 25 47 C42 45 60 54 57 73 C53 100 16 100 5 80'],
  4: ['M37 7 C28 28 18 46 5 62 C24 63 44 61 63 57', 'M46 36 L40 98'],
  5: ['M17 13 C16 25 14 35 12 47 C30 35 61 42 58 69 C55 98 18 100 4 82', 'M10.6 12 C27 13 44 10 59 5'],
  6: ['M50 6 C22 20 7 48 9 72 C12 101 58 100 58 72 C58 49 22 48 10 70'],
  A: ['M4 97 C14 66 24 36 33 5 C41 36 50 66 60 96', 'M14 67 C26 64 38 63 50 63'],
  B: ['M14 8 C14 37 13 66 11 95', 'M7.7 13.4 C63 2 64 42 15 48 C76 44 72 97 4.7 89.6'],
  C: ['M57 24 C44 -4 8 8 7 52 C6 102 44 104 60 78'],
  D: ['M14 8 C14 37 13 66 11 95', 'M7.7 13.4 C80 7 81 95 4.7 89.6'],
  F: ['M14 97 C14 66 14 38 13 8 C28 9 42 7 57 4', 'M14 50 C24 50 36 48 47 46'],
  '+': ['M1 37 C12 36 23 35 34 33', 'M19 19 C19 30 18 41 17 52'],
};
const WIDTH = { '+': 35 };
const GAP = 6;
/** How far from the best mark its circle is, the room it takes on each side, the pen's width too, and how far round the pen
    goes: over its own start. */
const [ROUND, SPACE, ONCE] = [31, 44, 6.9];
/** The pen's way, ms for each unit of it, and the time it is off the paper. */
const PEN = 'cubic-bezier(0.4, 0, 0.2, 1)';
const PACE = 1.25;
const LIFT = 60;

const widthOf = (mark) => [...mark].reduce((wide, char) => wide + GAP + (WIDTH[char] ?? 64), -GAP);

/** From the upper right, against the clock, a little wider all the time. */
function circle(wide) {
  const points = Array.from({ length: 97 }, (_, index) => {
    const t = index / 96;
    const [angle, grown] = [1.1 + ONCE * t, 0.96 + 0.1 * t];
    return `${wide / 2 + Math.cos(angle) * (wide / 2 + ROUND) * grown} ${50 - Math.sin(angle) * (50 + ROUND) * grown}`;
  });
  return `M${points.join(' L')}`;
}

/** `grades` are the marks, worst to best, and `label` what they are called. */
export function makeGrade(signal, section, { grades, label }) {
  const svg = add(signal, section, 'svg', 'plane-grade');
  const status = add(signal, section, 'p', 'plane-told');
  status.removeAttribute('aria-hidden');
  status.setAttribute('role', 'status');
  const widest = widthOf(grades.at(-1)) + 2 * SPACE;
  let [wide, tall] = [0, 0];
  let writing = 0; // counts the marks: a wiped one is not written on

  const size = () => Object.assign(svg.style, { width: `${(wide * tall) / 100}px`, height: `${tall}px` });

  return {
    /** Puts the middle of the mark at (x, y): `tall` px tall, or less where the best one would not fit `room`, a width and a
        height in px. */
    place(at) {
      tall = Math.min(at.tall, (100 * at.room[0]) / widest, (100 * at.room[1]) / (100 + 2 * SPACE));
      Object.assign(svg.style, { left: `${at.x}px`, top: `${at.y}px` });
      size();
    },
    /** Resolves once the pen is done. */
    async write(index) {
      const mine = (writing += 1);
      const mark = grades[index];
      const paths = [];
      [...mark].forEach((char, place) => {
        const before = place ? widthOf(mark.slice(0, place)) + GAP : 0;
        for (const stroke of STROKES[char]) paths.push([stroke, before]);
      });
      wide = widthOf(mark);
      if (index === grades.length - 1) paths.push([circle(wide), 0]);
      svg.setAttribute('viewBox', `0 0 ${wide} 100`);
      size();
      status.textContent = `${label}: ${mark}`;
      const strokes = paths.map(([d, before]) => {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('transform', `translate(${before} 0)`);
        path.style.visibility = 'hidden';
        return path;
      });
      svg.replaceChildren(...strokes);
      for (const path of strokes) {
        if (mine !== writing) return;
        const length = path.getTotalLength();
        path.style.visibility = '';
        // The gap is longer than the stroke, or a sliver of the next dash would show at its end.
        const strokeDasharray = `${length} ${length + 9}`;
        await path.animate([{ strokeDasharray, strokeDashoffset: length }, { strokeDasharray, strokeDashoffset: 0 }],
          { duration: LIFT + length * PACE, easing: PEN }).finished;
      }
    },
    wipe() {
      writing += 1;
      status.textContent = '';
      for (const path of svg.children) path.animate([{}, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(() => path.remove());
    },
  };
}
