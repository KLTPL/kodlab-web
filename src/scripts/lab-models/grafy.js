// Algorytmy grafowe: a breadth-first search. From the start node (double ring) the search spreads one level at a
// time, then the shortest way to the target is drawn over it. Clicking another node makes it the target and runs
// the search again: the one model here a visitor can play with. `next` does the same for the keyboard, node by node.

import { EASE_OUT, svgFrom } from '../lab-timeline.js';

// Inside the drawing's safe band (y 20 to 180), halos included.
const NODES = {
  A: [28, 100], B: [78, 46], C: [82, 154], D: [138, 104], E: [150, 34], F: [160, 164],
  G: [206, 64], H: [214, 142], I: [262, 36], J: [262, 166], T: [292, 102],
};
const EDGES = ['AB', 'AC', 'AD', 'BE', 'BD', 'CD', 'CF', 'DG', 'DH', 'EG', 'EI', 'FH', 'FJ', 'GI', 'GT', 'HT', 'HJ', 'IT'];
const START = 'A';
const STEP = 380; // ms per level of the search
const BEGIN = 250;

/** Breadth-first from START: each node's level and the node it was reached from. */
function search() {
  const level = { [START]: 0 };
  const parent = {};
  const queue = [START];
  while (queue.length) {
    const node = queue.shift();
    for (const edge of EDGES) {
      if (!edge.includes(node)) continue;
      const next = edge[0] === node ? edge[1] : edge[0];
      if (next in level) continue;
      level[next] = level[node] + 1;
      parent[next] = node;
      queue.push(next);
    }
  }
  return { level, parent };
}

const { level, parent } = search();
const at = (id) => NODES[id].join(' ');

export default function grafy({ replay }) {
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      ${EDGES.map(([a, b]) => `<path class="edge" d="M${at(a)} L${at(b)}" />`).join('')}
      ${Object.keys(parent).map((id) => `<path class="wave ink" data-to="${id}" pathLength="1" d="M${at(parent[id])} L${at(id)}" />`).join('')}
      <path class="route ink" pathLength="1" />
      ${Object.entries(NODES).map(([id, [x, y]]) => `
        <g class="node" data-node="${id}" transform="translate(${x} ${y})">
          <circle class="hit" r="16" />
          ${id === START ? '<circle r="11.5" />' : '<circle class="halo pop" r="12" />'}
          <circle class="dot" r="7" /><circle class="fill pop" r="7" />
        </g>`).join('')}
    </svg>`);
  const nodes = Object.fromEntries([...svg.querySelectorAll('.node')].map((el) => [el.dataset.node, el]));
  const waves = Object.fromEntries([...svg.querySelectorAll('.wave')].map((el) => [el.dataset.to, el]));
  const route = svg.querySelector('.route');
  let target = 'T';
  let path = [];

  // The result as the drawing's own state: what the search reached, and the way to the target.
  function settle() {
    path = [target];
    while (path[0] !== START) path.unshift(parent[path[0]]);
    route.setAttribute('d', `M${path.map(at).join(' L')}`);
    for (const [id, el] of Object.entries(nodes)) {
      el.classList.toggle('is-seen', level[id] <= level[target]);
      el.classList.toggle('is-path', path.includes(id));
      el.classList.toggle('is-target', id === target);
      waves[id]?.classList.toggle('is-seen', level[id] <= level[target]);
    }
  }
  settle();

  svg.addEventListener('click', (event) => {
    const node = event.target.closest('.node');
    if (!node || node.dataset.node === START) return;
    // The plate replays its drawing on a click as well; this click asks for a new search instead.
    event.stopPropagation();
    aim(node.dataset.node);
  });

  function aim(id) {
    target = id;
    settle();
    replay();
  }

  function next() {
    const ids = Object.keys(NODES).filter((id) => id !== START);
    aim(ids[(ids.indexOf(target) + 1) % ids.length]);
  }

  function choreograph(tl) {
    const reached = (id) => BEGIN + level[id] * STEP;
    const found = reached(target);
    const routeStart = found + 300;
    const routeTime = 220 * (path.length - 1);
    for (const [id, el] of Object.entries(nodes)) {
      if (id === START || level[id] > level[target]) continue;
      const fill = el.querySelector('.fill');
      const step = path.indexOf(id);
      if (step < 0) {
        tl.pop(fill, reached(id), 350);
        continue;
      }
      // On the way: lit by the search first, then filled in as the route passes.
      const passed = routeStart + (routeTime * step) / (path.length - 1);
      tl.track(fill, [[reached(id), { opacity: 0, scale: 0.2, easing: EASE_OUT }], [reached(id) + 350, { opacity: 0.4, scale: 1 }],
        [passed, { opacity: 0.4, scale: 1 }], [passed + 200, {}]]);
    }
    // Each edge the search takes runs from the node one level up, arriving as its node lights.
    for (const [id, wave] of Object.entries(waves)) {
      if (level[id] <= level[target]) tl.draw(wave, reached(id) - STEP + 40, STEP - 40);
    }
    tl.pop(nodes[target].querySelector('.halo'), found, 400);
    tl.draw(route, routeStart, routeTime);
  }

  return { svg, choreograph, next };
}
