// Warcabownik: a stretch of a draughts board. The bot (outlined pieces) thinks, plans a route, and takes two of the
// player's pieces in one move, then is crowned on the far row.

import { EASE_IN, EASE_OUT, svgFrom } from '../lab-timeline.js';

const SQUARE = 32;
// Columns past both edges show only in windows wider than the drawing.
const FIRST_COL = -4;
const LAST_COL = 13;
// Rows 0 to 4 fill the drawing's safe band (y 20 to 180); rows -1 and 5 show only where the window is tall enough.
const FIRST_ROW = -1;
const LAST_ROW = 5;
const TOP = 20;
const centre = ([col, row]) => [SQUARE / 2 + col * SQUARE, TOP + SQUARE / 2 + row * SQUARE];

// Squares as [column, row], row 0 at the top. The bot moves up the board.
const START = [1, 4];
const MIDWAY = [3, 2];
const END = [1, 0];
const TAKEN = [[2, 3], [2, 1]];
const PLAYER = [[4, 1], [6, 1], [5, 0], [8, 1], [8, -1], [11, 0]];
const BOT = [[3, 4], [5, 4], [6, 3], [9, 4], [0, 5], [-2, 3]];

function board() {
  let squares = '';
  for (let row = FIRST_ROW; row <= LAST_ROW; row += 1) {
    for (let col = FIRST_COL; col <= LAST_COL; col += 1) {
      if ((col + row + 10) % 2) squares += `<rect class="dark" x="${col * SQUARE}" y="${TOP + row * SQUARE}" width="${SQUARE}" height="${SQUARE}" />`;
    }
  }
  return squares;
}

function piece(square, kind, extra = '') {
  const [x, y] = centre(square);
  const inner = kind === 'player' ? '<circle class="cut" r="6" />' : '<circle class="thin" r="6" />';
  return `<g transform="translate(${x} ${y})"><g class="pop ${kind} ${extra}"><circle r="11" />${inner}</g></g>`;
}

export default function warcabownik() {
  const [sx, sy] = centre(START);
  const [mx, my] = centre(MIDWAY);
  const [ex, ey] = centre(END);
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      ${board()}
      ${PLAYER.map((square) => piece(square, 'player')).join('')}
      ${BOT.map((square) => piece(square, 'bot')).join('')}
      ${TAKEN.map((square) => piece(square, 'player', 'taken ghost')).join('')}
      <circle class="think pop ghost" cx="${sx}" cy="${sy}" r="15" />
      <path class="route ink ghost" pathLength="1" d="M${sx} ${sy} L${mx} ${my} L${ex} ${ey}" />
      <g transform="translate(${ex} ${ey})">
        <g class="pop bot mover">
          <circle r="11" />
          <path class="crown pop" d="M-5.5 3 V-3 L-2.75 0 L0 -4.5 L2.75 0 L5.5 -3 V3 Z" />
        </g>
      </g>
    </svg>`);

  function choreograph(tl) {
    const offset = ([col, row]) => `${(col - END[0]) * SQUARE}px ${(row - END[1]) * SQUARE}px`;
    const between = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // The bot weighs its move: a ring breathes twice around the piece, then the route draws itself.
    tl.track(svg.querySelector('.think'), [[0, { opacity: 0, scale: 0.8 }], [300, { opacity: 0.8, scale: 1 }],
      [600, { opacity: 0.2, scale: 1.15 }], [900, { opacity: 0.8, scale: 1 }], [1200, { opacity: 0, scale: 1.2 }]]);
    const route = svg.querySelector('.route');
    tl.draw(route, 500, 600);
    tl.track(route, [[500, { opacity: 0.6 }], [2300, { opacity: 0.6 }], [2600, { opacity: 0 }]]);
    // Two hops: up and over each piece, a little larger at the top of the jump.
    tl.track(svg.querySelector('.mover'), [
      [0, { translate: offset(START), scale: 1 }],
      [1150, { translate: offset(START), scale: 1, easing: EASE_OUT }],
      [1350, { translate: offset(between(START, MIDWAY)), scale: 1.3, easing: EASE_IN }],
      [1550, { translate: offset(MIDWAY), scale: 1 }],
      [1850, { translate: offset(MIDWAY), scale: 1, easing: EASE_OUT }],
      [2050, { translate: offset(between(MIDWAY, END)), scale: 1.3, easing: EASE_IN }],
      [2250, {}],
    ]);
    for (const [index, taken] of svg.querySelectorAll('.taken').entries()) {
      const at = 1500 + index * 700;
      tl.track(taken, [[at, { opacity: 1, scale: 1 }], [at + 350, { opacity: 0, scale: 0.5 }]], EASE_OUT);
    }
    tl.pop(svg.querySelector('.crown'), 2450, 500);
  }

  return { svg, choreograph };
}
