// Warcabownik as a toy: a game against its bot. The solid pieces are the visitor's and go down the board. The one under
// the pointer shows where it can go; drag it there, or press the square. The bot weighs its answer, as in the story,
// and plays it. Once a side has nowhere to go, the winner's pieces hop and the board is set out again. On a touch screen
// one of the pieces that can go is always lit.
// The rules and the bot: draughts-rules.js.

import { after, crowns, movesOf, think } from './draughts-rules.js';
import { mix, onEnd, story, tween, wait } from '../motion/live.js';

const NS = 'http://www.w3.org/2000/svg';
const [SQUARE, TOP, REACH] = [32, 20, 20];
const [HOP, SLIDE, THINK] = [340, 260, 620]; // ms: over a piece, to the next square, the bot's pause
const POP = { duration: 420, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'backwards' };
const GONE = { duration: 260, easing: 'ease-in', fill: 'forwards' };
const CROWN = 'M-5.5 3 V-3 L-2.75 0 L0 -4.5 L2.75 0 L5.5 -3 V3 Z';
const NEW_GAME = [[1, [[3, 0], [7, 0], [2, 1], [4, 1], [6, 1]]], [-1, [[4, 3], [6, 3], [3, 4], [5, 4], [7, 4]]]];

const centre = ([col, row]) => ({ x: SQUARE / 2 + col * SQUARE, y: TOP + SQUARE / 2 + row * SQUARE });
const squareAt = ({ x, y }) => [Math.floor(x / SQUARE), Math.floor((y - TOP) / SQUARE)];
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);

export default function draughts(svg, signal, by) {
  // The story's pieces, as it left them, are this game's opening.
  const told = [...svg.children].filter(({ localName }) => localName === 'g');
  const opening = told.filter((node) => !node.querySelector('.taken')).map((node) => {
    const [, x, y] = node.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/).map(Number);
    return { side: node.querySelector('.player') ? 1 : -1, king: Boolean(node.querySelector('.crown')), square: squareAt({ x, y }) };
  });
  for (const node of told) node.style.visibility = 'hidden';

  const layer = document.createElementNS(NS, 'g');
  layer.innerHTML = '<g class="lights"></g><g class="men"></g>';
  const [lights, men] = layer.children;
  svg.append(layer);

  const nodes = new Map(); // a piece's id -> its <g>
  const fallen = new Set(); // the ids of the pieces on their way off the board
  let cols = [0, 9];
  let pieces = [];
  let mine = []; // the visitor's moves, while it is their turn
  let chosen = null; // the piece whose moves are lit
  let route = null; // the lit move under the pointer
  let pointer = null;
  let held = null; // the chosen piece on the pointer: { x, y, moved }

  const nodeOf = ({ id }) => nodes.get(id);
  const put = (piece, { x, y }, lift = 0) => nodeOf(piece).setAttribute('transform', `translate(${x.toFixed(2)} ${(y - lift * 6).toFixed(2)}) scale(${(1 + 0.26 * lift).toFixed(3)})`);

  function add({ side, king, square }, delay) {
    const node = document.createElementNS(NS, 'g');
    node.innerHTML = `<g class="pop ${side > 0 ? 'player' : 'bot'}"><circle r="11" /></g>`;
    men.append(node);
    const piece = { id: nodes.size, side, king, square };
    nodes.set(piece.id, node);
    face(piece);
    put(piece, centre(square));
    if (delay !== undefined) node.firstElementChild.animate([{ scale: 0, opacity: 0 }, {}], { ...POP, delay });
    return piece;
  }
  function face({ id, side, king }) {
    const body = nodes.get(id).firstElementChild;
    body.querySelector('.face')?.remove();
    const style = side > 0 ? 'cut' : 'thin';
    body.insertAdjacentHTML('beforeend', king ? `<path class="face ${style} pop" d="${CROWN}" />` : `<circle class="face ${style}" r="6" />`);
  }

  // --- what lights up

  const movesFor = (piece) => mine.filter((move) => move.piece === piece);
  const line = (move) => [move.piece.square, ...move.path].map((square) => `${centre(square).x} ${centre(square).y}`).join(' L');

  function select(piece) {
    chosen = piece;
    route = null;
    if (!piece) {
      lights.replaceChildren();
      return;
    }
    const { x, y } = centre(piece.square);
    lights.innerHTML = `<circle class="toy-ring" cx="${x}" cy="${y}" r="14.5" />${movesFor(piece).map(({ path }) => {
      const spot = centre(path.at(-1));
      return `<circle class="toy-spot pop" cx="${spot.x}" cy="${spot.y}" r="4.5" />`;
    }).join('')}`;
    lights.querySelectorAll('.pop').forEach((spot, index) => spot.animate([{ scale: 0 }, {}], { ...POP, delay: index * 40 }));
  }
  function plan(move) {
    if (move === route) return;
    route = move;
    lights.querySelector('.toy-route')?.remove();
    if (move) lights.insertAdjacentHTML('afterbegin', `<path class="toy-route" d="M${line(move)}" />`);
  }

  // --- the game

  /** Carries a piece from where it is through the rest of its path, over what it takes. */
  async function carry(move, start, legs = move.path) {
    men.append(nodeOf(move.piece)); // above the pieces it jumps
    let from = start;
    for (const [index, square] of legs.entries()) {
      const to = centre(square);
      const prey = move.taken[move.path.length - legs.length + index];
      let hit = false;
      await tween(prey ? HOP : SLIDE, (t) => {
        const go = ease(t);
        put(move.piece, { x: mix(from.x, to.x, go), y: mix(from.y, to.y, go) }, prey ? Math.sin(Math.PI * t) : 0);
        if (prey && !hit && t > 0.55) {
          hit = true;
          remove(prey);
        }
      }, signal);
      from = to;
    }
  }
  function remove(piece) {
    if (fallen.has(piece.id)) return;
    fallen.add(piece.id);
    nodeOf(piece).firstElementChild.animate([{}, { scale: 0.4, opacity: 0 }], GONE);
  }

  async function make(move, start = centre(move.piece.square), legs = move.path) {
    mine = [];
    select(null);
    svg.style.cursor = '';
    await carry(move, start, legs);
    // Whatever a drag has carried the piece over goes as well.
    move.taken.forEach(remove);
    const crowned = crowns(move);
    pieces = after(move, pieces);
    if (crowned) {
      const king = pieces.find(({ id }) => id === move.piece.id);
      face(king);
      nodeOf(king).querySelector('.face').animate([{ scale: 0 }, {}], POP);
    }
  }

  async function answer() {
    const move = think(-1, pieces, cols);
    if (!move) return over(1);
    const { x, y } = centre(move.piece.square);
    lights.innerHTML = `<path class="toy-route ink" pathLength="1" d="M${line(move)}" /><circle class="toy-ring pop" cx="${x}" cy="${y}" r="15" />`;
    lights.firstElementChild.animate([{ strokeDashoffset: 1 }, {}], { duration: THINK * 0.6, easing: 'ease-out' });
    lights.lastElementChild.animate([{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }, { opacity: 0.2, scale: 1.15 }, { opacity: 1, scale: 1 }], THINK);
    await wait(THINK, signal);
    await make(move);
    return ready();
  }

  /** The visitor's turn. */
  function ready() {
    // The columns whose squares are whole in this window: a strip shows more of the board than a square one.
    const { width, height } = svg.getBoundingClientRect();
    const half = Math.max(160, (80 * width) / height);
    cols = [Math.ceil((160 - half) / SQUARE), Math.floor((160 + half) / SQUARE) - 1];
    mine = movesOf(1, pieces, cols);
    if (mine.length === 0) return over(-1);
    if (by.finger) select(mine[0].piece);
    else if (pointer) look(pointer);
    return undefined;
  }

  const visitor = (...move) => story(signal, async () => {
    await make(...move);
    await answer();
  });

  /** The winner's pieces hop, left to right; then everything is set out for a new game. */
  async function over(winner) {
    const crowd = pieces.filter(({ side }) => side === winner).sort((a, b) => a.square[0] - b.square[0]);
    crowd.forEach((piece, index) => nodeOf(piece).firstElementChild.animate([{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }],
      { duration: 380, delay: 150 + index * 80, easing: 'ease-in-out' }));
    await wait(900 + crowd.length * 80, signal);
    pieces.forEach(remove);
    await wait(420, signal);
    men.replaceChildren();
    nodes.clear();
    fallen.clear();
    pieces = NEW_GAME.flatMap(([side, squares], row) => squares.map((square, index) => add({ side, king: false, square }, row * 220 + index * 60)));
    await wait(700, signal);
    ready();
  }

  // --- the pointer

  const away = (point, square) => Math.hypot(point.x - centre(square).x, point.y - centre(square).y);
  const nearest = (point) => mine.map(({ piece }) => piece)
    .reduce((best, piece) => (best && away(point, best.square) <= away(point, piece.square) ? best : piece), null);
  function movable(point) {
    const piece = nearest(point);
    return piece && away(point, piece.square) < Math.max(SQUARE / 2, by.slack) ? piece : null;
  }
  const target = (point) => (chosen ? movesFor(chosen).find(({ path }) => away(point, path.at(-1)) < Math.max(REACH, by.slack)) ?? null : null);

  function look(point) {
    const move = target(point);
    const piece = movable(point);
    if (!move && piece && piece !== chosen) select(piece);
    else if (!chosen) select(nearest(point));
    plan(move);
    svg.style.cursor = move ? 'pointer' : piece ? 'grab' : '';
  }

  onEnd(signal, () => {
    layer.remove();
    svg.style.removeProperty('cursor');
    for (const node of told) node.style.removeProperty('visibility');
  });
  pieces = opening.map((piece) => add(piece));
  ready();

  return {
    move(point) {
      pointer = point;
      if (mine.length === 0) return;
      if (!held) {
        look(point);
        return;
      }
      held.moved ||= Math.hypot(point.x - held.x, point.y - held.y) > 5;
      put(chosen, point, held.moved ? 1 : 0.4);
      plan(target(point));
    },
    down(point) {
      pointer = point;
      if (mine.length === 0) return;
      look(point);
      if (route) {
        visitor(route);
        return;
      }
      if (!movable(point)) return;
      held = { ...point, moved: false };
      men.append(nodeOf(chosen));
      put(chosen, centre(chosen.square), 0.4);
      svg.style.cursor = 'grabbing';
    },
    up(point) {
      if (!held) return;
      const { moved } = held;
      held = null;
      const move = moved ? target(point) : null;
      // Dropped where it may go: only the last bit is left to travel.
      if (move) visitor(move, point, move.path.slice(-1));
      else {
        const piece = chosen;
        const home = centre(piece.square);
        const from = moved ? point : home;
        story(signal, () => tween(160, (t) => put(piece, { x: mix(from.x, home.x, ease(t)), y: mix(from.y, home.y, ease(t)) }, 0.4 * (1 - t)), signal));
        look(point);
      }
    },
    leave() {
      pointer = null;
      if (!held) select(null);
    },
    /** Plays a good move for the visitor; the bot answers it. */
    act() {
      const move = mine.length > 0 && !held && think(1, pieces, cols, 3);
      if (move) visitor(move);
    },
    reach(point) {
      if (mine.length === 0) return undefined;
      return !target(point) && movable(point) ? 'hold' : 'tap';
    },
    /** A piece picked up and put back: the game is the visitor's. */
    hint() {
      if (mine.length === 0 || held) return null;
      const [{ piece, path }] = chosen ? movesFor(chosen) : mine;
      const [from, to] = [centre(piece.square), centre(path[0])];
      const near = { x: mix(from.x, to.x, 0.55), y: mix(from.y, to.y, 0.55) };
      return { path: [from, near, near, from] };
    },
  };
}
