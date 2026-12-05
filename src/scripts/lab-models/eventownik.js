// Eventownik: an event's sign-up form. Someone fills it in, ticks the consent box and sends it; they take the first
// seat, and the rest of the seats fill as others sign up.

import { svgFrom } from '../lab-timeline.js';

const BUTTON = [66, 151];
const COLS = [174, 211, 248, 285];
const ROWS = [52, 100, 148];
const SEATS = ROWS.flatMap((y) => COLS.map((x) => [x, y]));

const seat = ([x, y]) => `
  <circle class="seat" cx="${x}" cy="${y}" r="16" />
  <g transform="translate(${x} ${y})"><g class="avatar pop"><circle cy="-6" r="6" /><path d="M-11 12 C-11 1 11 1 11 12" /></g></g>`;

export default function eventownik() {
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      <rect x="24" y="28" width="118" height="144" rx="6" />
      <path class="thick" d="M38 46 H94" />
      <path class="thin faint" d="M38 56 H78" />
      <g class="thin"><rect x="106" y="36" width="22" height="22" rx="3" /><path d="M106 43 H128 M111 33 V38 M123 33 V38" /></g>
      <rect class="thin" x="38" y="68" width="90" height="16" rx="3" />
      <rect class="thin" x="38" y="92" width="90" height="16" rx="3" />
      <path class="typed ink" pathLength="1" d="M44 76 H98" />
      <path class="typed ink" pathLength="1" d="M44 100 H84" />
      <rect class="thin" x="38" y="118" width="12" height="12" rx="2" />
      <path class="thin faint" d="M56 124 H112" />
      <path class="tick pop" d="M40.5 124 L43.5 127 L48.5 121" />
      <g class="button pop"><rect class="solid" x="38" y="142" width="56" height="18" rx="9" /><path class="cut" d="M52 151 H80" /></g>
      ${SEATS.map(seat).join('')}
    </svg>`);

  function choreograph(tl) {
    // Typing into the two fields, a tick, and a press of the button.
    const [name, mail] = svg.querySelectorAll('.typed');
    tl.draw(name, 300, 650, 'linear');
    tl.draw(mail, 1050, 500, 'linear');
    tl.pop(svg.querySelector('.tick'), 1650, 350);
    tl.track(svg.querySelector('.button'), [[1950, { scale: 1 }], [2050, { scale: 0.88 }], [2200, {}]]);
    // The one who signed up flies to the first seat; the others follow, seat by seat.
    const [first, ...others] = svg.querySelectorAll('.avatar');
    const from = `${BUTTON[0] - SEATS[0][0]}px ${BUTTON[1] - SEATS[0][1]}px`;
    tl.track(first, [
      [2100, { translate: from, scale: 0.3, opacity: 0 }],
      [2200, { translate: from, scale: 0.7, opacity: 1 }],
      [2650, {}],
    ]);
    others.forEach((avatar, index) => tl.pop(avatar, 2700 + index * 60, 380));
  }

  return { svg, choreograph };
}
