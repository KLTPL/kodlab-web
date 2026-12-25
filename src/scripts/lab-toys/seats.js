// Eventownik as a toy: the guest under the pointer gets up, and an empty seat shows who could sit there. A press on a
// seat sends its guest away or lets one in (drag to do a whole row), and the form's button signs up one more. When the
// event is full the button empties the room. A finger only taps here.

import { onEnd } from '../motion/live.js';

const [COLS, ROWS] = [[174, 211, 248, 285], [52, 100, 148]];
const SEATS = ROWS.flatMap((y) => COLS.map((x) => [x, y]));
const BUTTON = { x: 66, y: 151 };
const IN = { duration: 420, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)', fill: 'both' };
const OUT = { duration: 200, easing: 'ease-in', fill: 'both' };
const SHOWN = 5; // the seat the hand taps
const FAINT = { scale: 0.85, opacity: 0.35, translate: '0 0' };

export default function seats(svg, signal, by) {
  const guests = [...svg.querySelectorAll('.avatar')];
  const button = svg.querySelector('.button');
  const taken = guests.map(() => true);
  let filling = null; // while the button is held: does the pointer bring guests in or send them away?
  let over = -1; // the seat under the pointer

  function set(index, here, { delay = 0, from } = {}) {
    if (taken[index] === here) return;
    taken[index] = here;
    for (const animation of guests[index].getAnimations()) animation.cancel();
    const start = from ? { translate: from, scale: 0.6, opacity: 1 } : { translate: '0 4px', scale: 0, opacity: 0 };
    guests[index].animate(here ? [start, { translate: '0 0', scale: 1, opacity: 1 }] : [{ scale: 1, opacity: 1, translate: '0 0' }, { scale: 0.4, opacity: 0, translate: '0 -9px' }],
      { ...(here ? IN : OUT), ...(from && { duration: 520, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)' }), delay });
  }
  /** The seat under the pointer answers it; the one it left settles again. */
  function hover(seat) {
    if (seat === over) return;
    const [left, entered] = [over, seat];
    over = seat;
    if (left >= 0 && !taken[left]) guests[left].animate([FAINT, { scale: 0.6, opacity: 0, translate: '0 0' }], OUT);
    if (entered < 0 || filling !== null) return;
    if (taken[entered]) guests[entered].animate([{ translate: '0 0' }, { translate: '0 -5px' }, { translate: '0 0' }], { duration: 360, easing: 'ease-in-out' });
    else guests[entered].animate([{ scale: 0.5, opacity: 0, translate: '0 0' }, FAINT], IN);
  }
  /** One more signs up; a full room empties. */
  function sign() {
    button.animate([{ scale: 1 }, { scale: 0.86, offset: 0.3 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
    const free = taken.indexOf(false);
    if (free < 0) taken.forEach((_, index) => set(index, false, { delay: index * 35 }));
    else set(free, true, { from: `${BUTTON.x - SEATS[free][0]}px ${BUTTON.y - SEATS[free][1]}px` });
  }
  function seatAt({ x, y }) {
    const far = SEATS.map(([cx, cy]) => Math.hypot(x - cx, y - cy));
    const near = far.indexOf(Math.min(...far));
    return far[near] < Math.max(18, by.slack) ? near : -1;
  }
  const onButton = ({ x, y }) => Math.abs(x - BUTTON.x) < 30 + by.slack / 2 && Math.abs(y - BUTTON.y) < 11 + by.slack / 2;

  onEnd(signal, () => {
    svg.style.removeProperty('cursor');
    for (const node of [...guests, button]) for (const animation of node.getAnimations()) animation.cancel();
  });

  return {
    move(point) {
      const seat = seatAt(point);
      svg.style.cursor = seat >= 0 || onButton(point) ? 'pointer' : '';
      hover(seat);
      if (filling !== null && seat >= 0) set(seat, filling);
    },
    down(point) {
      const seat = seatAt(point);
      if (seat >= 0) {
        filling = !taken[seat];
        set(seat, filling);
      } else if (onButton(point)) sign();
    },
    up() { filling = null; },
    leave() {
      filling = null;
      hover(-1);
    },
    act: sign,
    reach: (point) => (seatAt(point) >= 0 || onButton(point) ? 'tap' : undefined),
    hint() {
      const [x, y] = SEATS[SHOWN];
      return { path: [{ x, y }] };
    },
  };
}
