// Szachy online: written by hand, from scratch. The board draws itself line by line, the pieces take their places,
// and the white knight shows where it may go before it takes the bishop.

import { EASE_IN, EASE_OUT, svgFrom } from '../lab-timeline.js';

// Five ranks fit the drawing's safe band (y 20 to 180); a sixth shows where the window is tall enough.
const SIZE = 32;
const LEFT = 32;
const TOP = 21;
const COLS = 8;
const ROWS = 6;
const centre = ([col, row]) => [LEFT + SIZE / 2 + col * SIZE, TOP + SIZE / 2 + row * SIZE];

// Each piece drawn in a 32-unit box around its centre, standing on y = 13, and set at the squares' scale.
const SHAPES = {
  pawn: '<path d="M-8 13 Q-8 6 -4 2 H4 Q8 6 8 13 Z" /><circle cy="-4" r="5.5" />',
  rook: '<path d="M-8 13 V9 H-6 V-4 H-8 V-12 H-4 V-8 H-1.5 V-12 H1.5 V-8 H4 V-12 H8 V-4 H6 V9 H8 V13 Z" />',
  king: '<path d="M-8 13 L-6 0 H6 L8 13 Z M-6 0 Q-10 -9 0 -6 Q10 -9 6 0 M0 -6 V-14 M-3.5 -10.5 H3.5" />',
  bishop: '<path d="M-7 13 H7 L4 4 Q9 -3 0 -11 Q-9 -3 -4 4 Z M2 -5 L-2 -1" /><circle cy="-13" r="2" />',
  knight: '<path d="M-7 13 H8 Q9 -2 2 -10 L1 -14 L-2 -10 Q-8 -7 -10 0 L-8 3 L-3 0 Q-2 6 -7 13 Z" /><circle class="solid" cx="-1.5" cy="-5" r="1.2" />',
};
const KNIGHT_FROM = [2, 3];
const KNIGHT_TO = [3, 1];
const MOVES = [[0, 2], [0, 4], [1, 1], [4, 2], [4, 4]];
const PIECES = [
  ['rook', 'black', [0, 0]], ['king', 'black', [6, 0]], ['pawn', 'black', [5, 1]], ['pawn', 'black', [6, 1]],
  ['pawn', 'black', [7, 1]], ['pawn', 'white', [3, 4]], ['pawn', 'white', [5, 4]], ['pawn', 'white', [6, 4]],
];

function grid() {
  let lines = '';
  for (let row = 0; row <= ROWS; row += 1) {
    const y = TOP + row * SIZE;
    lines += `<path class="rule ink" pathLength="1" d="M${LEFT} ${y} H${LEFT + COLS * SIZE}" />`;
  }
  for (let col = 0; col <= COLS; col += 1) {
    const x = LEFT + col * SIZE;
    lines += `<path class="rule ink" pathLength="1" d="M${x} ${TOP} V${TOP + ROWS * SIZE}" />`;
  }
  let squares = '';
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if ((col + row) % 2) squares += `<rect class="dark" x="${LEFT + col * SIZE}" y="${TOP + row * SIZE}" width="${SIZE}" height="${SIZE}" />`;
    }
  }
  return `<g class="squares">${squares}</g>${lines}`;
}

function piece(shape, colour, square, extra = '') {
  const [x, y] = centre(square);
  return `<g transform="translate(${x} ${y}) scale(${SIZE / 36})"><g class="pop piece ${colour} ${extra}">${SHAPES[shape]}</g></g>`;
}

export default function szachy() {
  const [fx, fy] = centre(KNIGHT_FROM);
  const [tx, ty] = centre(KNIGHT_TO);
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      ${grid()}
      <rect class="selected ghost" x="${fx - SIZE / 2}" y="${fy - SIZE / 2}" width="${SIZE}" height="${SIZE}" />
      ${MOVES.map((square) => `<circle class="move pop ghost" cx="${centre(square)[0]}" cy="${centre(square)[1]}" r="4.5" />`).join('')}
      <circle class="target pop ghost" cx="${tx}" cy="${ty}" r="${SIZE / 2 - 3}" />
      ${PIECES.map(([shape, colour, square]) => piece(shape, colour, square)).join('')}
      ${piece('bishop', 'black', KNIGHT_TO, 'taken ghost')}
      ${piece('knight', 'white', KNIGHT_TO, 'knight')}
    </svg>`);

  function choreograph(tl) {
    // The board, as a hand would rule it: across first, then down.
    for (const [index, rule] of svg.querySelectorAll('.rule').entries()) {
      const across = index <= ROWS;
      const at = across ? index * 70 : 420 + (index - ROWS - 1) * 55;
      tl.draw(rule, at, across ? 380 : 300);
    }
    tl.fadeIn(svg.querySelector('.squares'), 850, 400);
    const pieces = [...svg.querySelectorAll('.piece:not(.taken, .knight)'), svg.querySelector('.taken')];
    for (const [index, el] of pieces.entries()) tl.pop(el, 1100 + index * 50, 400);
    const knight = svg.querySelector('.knight');
    // The knight moves inside its piece's scaled box: distances on the board grow by the same factor there.
    const unit = 36 / SIZE;
    const from = `${(fx - tx) * unit}px ${(fy - ty) * unit}px`;
    const apex = `${((fx - tx) / 2) * unit}px ${((fy - ty) / 2 - 10) * unit}px`;
    // Picked up: its square lights, its moves appear, and it jumps: up over the board and down onto the bishop.
    tl.track(knight, [
      [1100 + pieces.length * 50, { translate: from, scale: 0.2, opacity: 0, easing: EASE_OUT }],
      [1500 + pieces.length * 50, { translate: from, scale: 1, opacity: 1 }],
      [2550, { translate: from, scale: 1, opacity: 1, easing: EASE_OUT }],
      [2750, { translate: apex, scale: 1.25, opacity: 1, easing: EASE_IN }],
      [2950, {}],
    ]);
    tl.track(svg.querySelector('.selected'), [[1950, { opacity: 0 }], [2100, { opacity: 1 }], [2850, { opacity: 1 }], [3050, { opacity: 0 }]]);
    const marks = [...svg.querySelectorAll('.move'), svg.querySelector('.target')];
    for (const [index, mark] of marks.entries()) {
      const at = 2050 + index * 60;
      tl.track(mark, [[at, { opacity: 0, scale: 0.3 }], [at + 250, { opacity: 1, scale: 1 }], [2850, { opacity: 1, scale: 1 }], [3050, { opacity: 0, scale: 0.6 }]], EASE_OUT);
    }
    // Taken as the knight lands. Its first keyframe is empty, so until then its pop above still shows.
    tl.track(svg.querySelector('.taken'), [[2900, {}], [3150, { opacity: 0, scale: 0.5 }]], EASE_OUT);
  }

  return { svg, choreograph };
}
