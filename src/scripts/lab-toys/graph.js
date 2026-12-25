// Algorytmy grafowe as a toy: the shortest way runs from the start to the node nearest the pointer, and any node can be
// dragged: its neighbours are pulled along, and the way changes as soon as another one is shorter. The story searches
// level by level; here distances count (Dijkstra), so the picture is always right.

import { clamp, loop, onEnd } from '../motion/live.js';

const START = 'A';
const [REACH, STICK] = [17, 9]; // a grab, and how much closer another node must be to become the target
const EDGE = 60; // how hard an edge holds its length, and
const HOME = 34; // how hard a node holds its place, both per second squared
const DRAG = 9; // per second
const DRAW = 320; // ms for the way to run to a new target
const SHORTER = 2; // two ways about as long would flicker: the one that shows stays until another is shorter by this
const BAND = [34, 166];
const POP = { duration: 380, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' };

export default function graph(svg, signal, by) {
  const [edges, waves] = ['edge', 'wave'].map((name) => [...svg.querySelectorAll(`.${name}`)]);
  const route = svg.querySelector('.route');
  const nodes = [...svg.querySelectorAll('.node')].map((el) => {
    const [, x, y] = el.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/).map(Number);
    return { id: el.dataset.node, el, x, y, vx: 0, vy: 0, home: { x, y } };
  });
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]));
  const corner = nodes.reduce((a, b) => (b.x - b.y > a.x - a.y ? b : a)); // the top right one, which the hand shows
  const nearest = (x, y) => nodes.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
  const links = edges.map((el) => {
    const [x0, y0, x1, y1] = el.getAttribute('d').match(/[-\d.]+/g).map(Number);
    const [a, b] = [nearest(x0, y0), nearest(x1, y1)];
    return { el, a, b, rest: Math.hypot(a.x - b.x, a.y - b.y) };
  });
  // What the drawing looks like now, to put back at the end.
  const before = [...edges, ...waves, route, ...nodes.map(({ el }) => el)]
    .map((el) => ({ el, was: ['d', 'transform', 'class'].map((name) => [name, el.getAttribute(name)]) }));

  let target = nodes.find(({ el }) => el.classList.contains('is-target'));
  let way = route.getAttribute('d').match(/[-\d.]+ [-\d.]+/g).map((pair) => nearest(...pair.split(' ').map(Number)).id);
  let shown = 1; // the share of the way that is drawn
  let from = 0; // and what it was when the way last changed
  let time = DRAW;
  let held = null;
  let grip = { x: 0, y: 0 };

  /** Dijkstra: how far each node is from the start, and which node it is reached from. */
  function search() {
    const far = Object.fromEntries(nodes.map(({ id }) => [id, Infinity]));
    const parent = {};
    const open = new Set(nodes);
    far[START] = 0;
    while (open.size) {
      const node = [...open].reduce((a, b) => (far[b.id] < far[a.id] ? b : a));
      open.delete(node);
      for (const { a, b } of links) {
        if (a !== node && b !== node) continue;
        const next = a === node ? b : a;
        const length = far[node.id] + Math.hypot(a.x - b.x, a.y - b.y);
        if (length >= far[next.id]) continue;
        far[next.id] = length;
        parent[next.id] = node.id;
      }
    }
    return { far, parent };
  }

  const point = ({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const lengthOf = (ids) => ids.slice(1).reduce((sum, id, index) => sum + Math.hypot(byId[id].x - byId[ids[index]].x, byId[id].y - byId[ids[index]].y), 0);

  function draw() {
    const { far, parent } = search();
    let ids = [target.id];
    while (ids[0] !== START) ids.unshift(parent[ids[0]]);
    if (way.at(-1) === target.id && lengthOf(way) <= far[target.id] + SHORTER) ids = way;
    if (ids.join() !== way.join()) {
      // What both ways share stays drawn; the rest runs on from there.
      const common = ids.findIndex((id, index) => id !== way[index]);
      from = common < 0 ? 1 : lengthOf(ids.slice(0, common)) / lengthOf(ids);
      [way, time] = [ids, 0];
    }
    shown = from + (1 - from) * (1 - (1 - time / DRAW) ** 3);
    for (const { el, a, b } of links) el.setAttribute('d', `M${point(a)} L${point(b)}`);
    for (const wave of waves) {
      const { to } = wave.dataset;
      wave.setAttribute('d', `M${point(byId[parent[to]])} L${point(byId[to])}`);
      wave.classList.toggle('is-seen', far[to] <= far[target.id]);
    }
    for (const { id, el, x, y } of nodes) {
      el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      el.classList.toggle('is-seen', far[id] <= far[target.id]);
      el.classList.toggle('is-path', way.includes(id));
      el.classList.toggle('is-target', id === target.id);
    }
    route.setAttribute('d', `M${way.map((id) => point(byId[id])).join(' L')}`);
    route.style.strokeDashoffset = 1 - shown;
  }

  const wake = loop(signal, (dt) => {
    // In small steps: the edges are springs, and they stiffen one another.
    const h = dt / 4;
    for (let step = 0; step < 4; step += 1) {
      for (const node of nodes) {
        node.fx = (node.home.x - node.x) * HOME;
        node.fy = (node.home.y - node.y) * HOME;
      }
      for (const { a, b, rest } of links) {
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const length = Math.hypot(dx, dy) || 1;
        const pull = (EDGE * (length - rest)) / length;
        a.fx += dx * pull;
        a.fy += dy * pull;
        b.fx -= dx * pull;
        b.fy -= dy * pull;
      }
      for (const node of nodes) {
        if (node === held) continue;
        node.vx = (node.vx + node.fx * h) * Math.exp(-DRAG * h);
        node.vy = (node.vy + node.fy * h) * Math.exp(-DRAG * h);
        node.x += node.vx * h;
        node.y += node.vy * h;
      }
    }
    time = Math.min(DRAW, time + dt * 1000);
    draw();
    return held !== null || time < DRAW || nodes.some(({ vx, vy }) => Math.hypot(vx, vy) > 0.6);
  });

  function aim(node) {
    if (node === target || node.id === START) return;
    target = node;
    target.el.querySelector('.halo').animate([{ scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1 }], POP);
    wake();
  }
  const distance = (node, { x, y }) => Math.hypot(node.x - x, node.y - y);
  const isOn = (node, at) => distance(node, at) < Math.max(REACH, by.slack);
  function look(at) {
    const node = nearest(at.x, at.y);
    if (distance(node, at) < distance(target, at) - STICK) aim(node);
    svg.style.cursor = isOn(node, at) ? 'grab' : '';
  }

  /** Where a node is dropped is where it lives from now on, and the edges are as long as they are. */
  function settle() {
    held.home = { x: held.x, y: held.y };
    [held.vx, held.vy] = [0, 0];
    held = null;
    for (const link of links) link.rest = Math.hypot(link.a.home.x - link.b.home.x, link.a.home.y - link.b.home.y);
  }

  onEnd(signal, () => {
    svg.style.removeProperty('cursor');
    route.style.removeProperty('stroke-dashoffset');
    for (const { el, was } of before) {
      for (const [name, value] of was) {
        if (value === null) el.removeAttribute(name);
        else el.setAttribute(name, value);
      }
    }
  });
  draw();

  return {
    move(at) {
      if (!held) {
        look(at);
        return;
      }
      const { width, height } = svg.getBoundingClientRect();
      const half = Math.max(160, (80 * width) / height) - 14;
      held.x = clamp(at.x + grip.x, 160 - half, 160 + half);
      held.y = clamp(at.y + grip.y, ...BAND);
      wake();
    },
    down(at) {
      const node = nearest(at.x, at.y);
      aim(node);
      if (!isOn(node, at)) return;
      held = node;
      grip = { x: node.x - at.x, y: node.y - at.y };
      svg.style.cursor = 'grabbing';
    },
    up(at) {
      if (held) settle();
      look(at);
    },
    leave() {
      svg.style.removeProperty('cursor');
    },
    /** The way to the next node. */
    act() {
      const others = nodes.filter(({ id }) => id !== START);
      aim(others[(others.indexOf(target) + 1) % others.length]);
    },
    reach: (at) => (isOn(nearest(at.x, at.y), at) ? 'hold' : 'tap'),
    /** The way to the last node in the top row, which is then pulled a little further in. */
    hint() {
      const { x, y } = corner;
      return { path: [{ x, y }, { x: x - 22, y: y + 26 }] };
    },
  };
}
