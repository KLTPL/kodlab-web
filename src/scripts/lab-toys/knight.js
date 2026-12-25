// Szachy online as a toy: the white knight goes on taking the black pieces. Its moves light up as the pointer
// comes over the board; drag it or click a lit square. When the last piece is gone they all come back. On a touch screen
// they are lit all the time.

import { loop, onEnd } from '../motion/live.js';

const NS = 'http://www.w3.org/2000/svg';
const [SIZE, LEFT, TOP, COLS, ROWS] = [32, 32, 21, 8, 6];
const JUMPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const FLIGHT = 0.36; // seconds
const POP = { duration: 420, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' };
const centre = ([col, row]) => ({ x: LEFT + SIZE / 2 + col * SIZE, y: TOP + SIZE / 2 + row * SIZE });
const squareAt = ({ x, y }) => [Math.floor((x - LEFT) / SIZE), Math.floor((y - TOP) / SIZE)];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

export default function knight(svg, signal, by) {
  const pieces = [...svg.querySelectorAll('.piece:not(.taken)')].map((node) => {
    const holder = node.parentElement;
    const [, x, y] = holder.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/).map(Number);
    return { node, holder, from: holder.getAttribute('transform'), square: squareAt({ x, y }), black: node.classList.contains('black'), gone: false };
  });
  const horse = pieces.find(({ node }) => node.classList.contains('knight'));
  const scale = Number(horse.from.match(/scale\(([-\d.]+)\)/)[1]);
  const lights = document.createElementNS(NS, 'g');
  svg.querySelector('.piece').parentElement.before(lights);

  let held = null; // the pointer while it carries the knight
  let start = null;
  let flight = null;
  const at = { ...centre(horse.square), lift: 0 };

  const others = () => pieces.filter((piece) => piece !== horse && !piece.gone);
  const moves = () => JUMPS.map(([dx, dy]) => [horse.square[0] + dx, horse.square[1] + dy])
    .filter(([col, row]) => col >= 0 && row >= 0 && col < COLS && row < ROWS - 1) // the sixth rank is mostly cut off
    .filter((square) => !others().some((piece) => !piece.black && same(piece.square, square)));

  function light(on) {
    if (!on) return lights.replaceChildren();
    const { x, y } = centre(horse.square);
    lights.innerHTML = `<rect class="selected" x="${x - SIZE / 2}" y="${y - SIZE / 2}" width="${SIZE}" height="${SIZE}" />${moves().map((square) => {
      const spot = centre(square);
      const taking = others().some((piece) => same(piece.square, square));
      return taking ? `<circle class="target pop" cx="${spot.x}" cy="${spot.y}" r="${SIZE / 2 - 2}" />` : `<circle class="move pop" cx="${spot.x}" cy="${spot.y}" r="4.5" />`;
    }).join('')}`;
    lights.querySelectorAll('.pop').forEach((node, index) => node.animate([{ scale: 0 }, { scale: 1 }], { ...POP, delay: index * 25, fill: 'backwards' }));
    return undefined;
  }

  const place = () => horse.holder.setAttribute('transform', `translate(${at.x.toFixed(2)} ${(at.y - at.lift * 9).toFixed(2)}) scale(${(scale * (1 + 0.22 * at.lift)).toFixed(4)})`);

  const wake = loop(signal, (dt) => {
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / FLIGHT);
      const t = 1 - (1 - flight.t) ** 2.2;
      at.x = flight.from.x + (flight.to.x - flight.from.x) * t;
      at.y = flight.from.y + (flight.to.y - flight.from.y) * t;
      at.lift = Math.max(flight.from.lift * (1 - t), Math.sin(Math.PI * flight.t));
      place();
      if (flight.t < 1) return true;
      const { land } = flight;
      flight = null;
      land?.();
      return false;
    }
    if (!held) return false;
    at.x += (held.x - at.x) * Math.min(1, dt * 40);
    at.y += (held.y + 4 - at.y) * Math.min(1, dt * 40);
    at.lift += (1 - at.lift) * Math.min(1, dt * 14);
    place();
    return true;
  });

  function go(square) {
    light(false);
    flight = { from: { ...at }, to: centre(square), t: 0, land: () => {
      horse.square = square;
      const prey = others().find((piece) => same(piece.square, square));
      if (prey) {
        prey.gone = true;
        prey.node.animate([{ scale: 1, opacity: 1 }, { scale: 0.2, opacity: 0 }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
        if (!others().some(({ black }) => black)) return again();
      }
      return light(true);
    } };
    wake();
  }

  /** Every black piece back where it began, but for the square the knight is on. */
  function again() {
    const back = pieces.filter((piece) => piece.gone && !same(piece.square, horse.square));
    back.forEach((piece, index) => {
      piece.gone = false;
      for (const animation of piece.node.getAnimations()) animation.cancel();
      piece.node.animate([{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], { ...POP, delay: 500 + index * 90, fill: 'backwards' });
    });
    light(true);
  }

  onEnd(signal, () => {
    lights.remove();
    svg.style.removeProperty('cursor');
    for (const { node, holder, from } of pieces) {
      holder.setAttribute('transform', from);
      for (const animation of node.getAnimations()) animation.cancel();
    }
  });
  const legal = (square) => moves().some((move) => same(move, square));
  const away = ({ x, y }, square) => Math.hypot(x - centre(square).x, y - centre(square).y);
  /** The square the knight can go to at `point`. A finger need not hit it exactly. */
  function goal(point) {
    const near = moves().reduce((best, move) => (best && away(point, best) <= away(point, move) ? best : move), null);
    const exact = squareAt(point);
    if (legal(exact)) return exact;
    return near && away(point, near) < by.slack ? near : null;
  }
  const onHorse = (point) => same(squareAt(point), horse.square) || Math.hypot(point.x - at.x, point.y - at.y) < by.slack;
  /** Takes a piece if it can, or goes where it can take one next. */
  function choice() {
    const prey = (square) => others().some((piece) => same(piece.square, square));
    const near = (square) => JUMPS.some(([dx, dy]) => prey([square[0] + dx, square[1] + dy]));
    const options = moves();
    return options.find(prey) ?? options.find(near) ?? options[0];
  }
  const aim = (point) => {
    const square = squareAt(point);
    svg.style.cursor = same(square, horse.square) ? 'grab' : legal(square) ? 'pointer' : '';
  };

  if (by.finger) light(true);

  return {
    move(point) {
      if (!lights.childElementCount && !flight && !held) light(true);
      if (held) {
        held = point;
        wake();
      } else aim(point);
    },
    down(point) {
      if (flight?.home) flight = null;
      if (flight) return;
      if (!lights.childElementCount) light(true);
      const square = goal(point);
      if (!square && onHorse(point)) {
        held = point;
        start = point;
        svg.style.cursor = 'grabbing';
        wake();
      } else if (square) go(square);
    },
    up(point) {
      if (!held) return;
      held = null;
      const square = goal(point);
      if (Math.hypot(point.x - start.x, point.y - start.y) > 6 && square) go(square);
      else {
        flight = { from: { ...at }, to: centre(horse.square), t: 0.5, home: true, land: () => light(true) };
        wake();
      }
      aim(point);
    },
    leave() {
      if (!held) light(false);
    },
    act() {
      if (!flight && !held) go(choice());
    },
    reach(point) {
      if (flight && !flight.home) return undefined;
      if (goal(point)) return 'tap';
      return onHorse(point) ? 'hold' : undefined;
    },
    hint: () => (flight || held ? null : { path: [centre(horse.square), centre(choice())] }),
  };
}
