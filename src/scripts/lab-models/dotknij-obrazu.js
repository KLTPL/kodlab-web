// Dotknij obrazu: a painting in its frame, explored by a finger. What the finger touches sounds (rings and a note)
// and trembles at its edges; a double tap on the sun brings up its spoken description.

import { EASE_OUT, svgFrom } from '../lab-timeline.js';

const TREE = [112, 98];
const SUN = [210, 68];
const FINGER = 'M-9 4 A9 9 0 0 1 9 4 V160 H-9 Z';
const NAIL = 'M-5 6 A5 5 0 0 1 5 6 V11 H-5 Z';
const NOTE = '<ellipse class="solid" rx="3.6" ry="2.7" transform="rotate(-20)" /><path d="M3.2 -1 V-15 L9 -12" />';

const rings = (kind, [x, y], count) => Array.from({ length: count },
  () => `<circle class="ring ${kind} pop ghost" cx="${x}" cy="${y}" r="10" />`).join('');

export default function dotknijObrazu() {
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      <rect x="66" y="24" width="188" height="152" />
      <rect class="thin" x="74" y="32" width="172" height="136" />
      <path class="thin" d="M74 136 C104 116 132 120 160 128 C188 136 218 122 246 116" />
      <g class="tree"><path d="M${TREE[0]} 134 V114" /><circle cx="${TREE[0]}" cy="${TREE[1]}" r="16" /></g>
      <g class="sun"><circle cx="${SUN[0]}" cy="${SUN[1]}" r="14" /></g>
      <path class="thin" d="M146 60 q6 -6 12 0 q6 -6 12 0" />
      ${rings('at-tree', TREE, 3)}${rings('at-sun', SUN, 3)}${rings('tap', SUN, 2)}
      <g class="note at-tree ghost" transform="translate(140 78)">${NOTE}</g>
      <g class="note at-sun ghost" transform="translate(236 100)">${NOTE}</g>
      <g transform="translate(${SUN[0]} ${SUN[1] + 4})">
        <g class="finger"><path class="occlude" d="${FINGER}" /><path class="thin" d="${NAIL}" /></g>
      </g>
      <g class="bubble pop">
        <path class="occlude" d="M236 22 H300 A8 8 0 0 1 308 30 V56 A8 8 0 0 1 300 64 H252 L238 76 L240 64 H236 A8 8 0 0 1 228 56 V30 A8 8 0 0 1 236 22 Z" />
        <path class="thin" d="M240 34 H296 M240 43 H290 M240 52 H268" />
      </g>
    </svg>`);

  function choreograph(tl) {
    const finger = svg.querySelector('.finger');
    const toTree = `${TREE[0] - SUN[0]}px ${TREE[1] - SUN[1]}px`;
    const pressTree = `${TREE[0] - SUN[0]}px ${TREE[1] - SUN[1] + 3}px`;
    // In from below to the tree, a press; across to the sun, a press, then two quick taps.
    tl.track(finger, [
      [0, { translate: `${TREE[0] - SUN[0]}px 150px` }],
      [650, { translate: toTree }], [760, { translate: pressTree }], [880, { translate: toTree }],
      [1650, { translate: toTree }],
      [2200, { translate: '0 0' }], [2310, { translate: '0 3px' }], [2430, { translate: '0 0' }],
      [2950, { translate: '0 0' }], [3020, { translate: '0 3px' }], [3090, { translate: '0 0' }],
      [3160, { translate: '0 3px' }], [3230, {}],
    ]);
    // Each touch: rings spread from the fingertip, a note rises, and the object trembles.
    const sound = (kind, at) => {
      for (const [index, ring] of svg.querySelectorAll(`.ring.${kind}`).entries()) {
        const start = at + index * 170;
        tl.track(ring, [[start, { opacity: 0.9, scale: 1 }], [start + 900, { opacity: 0, scale: 3.4 }]], EASE_OUT);
      }
      tl.track(svg.querySelector(`.note.${kind}`), [[at + 80, { opacity: 0, translate: '0 6px' }],
        [at + 300, { opacity: 1, translate: '0 0' }], [at + 900, { opacity: 1, translate: '0 -6px' }], [at + 1200, { opacity: 0, translate: '0 -9px' }]]);
    };
    sound('at-tree', 760);
    sound('at-sun', 2310);
    const tremble = (el, at) => tl.track(el, [0, 1.6, -1.6, 1.4, -1.4, 1, -1, 0.6, -0.6, 0]
      .map((x, index) => [at + index * 55, { translate: `${x}px 0` }]), 'linear');
    tremble(svg.querySelector('.tree'), 780);
    tremble(svg.querySelector('.sun'), 2330);
    for (const [index, ring] of svg.querySelectorAll('.ring.tap').entries()) {
      const start = 3020 + index * 140;
      tl.track(ring, [[start, { opacity: 0.9, scale: 1 }], [start + 450, { opacity: 0, scale: 1.9 }]], EASE_OUT);
    }
    tl.pop(svg.querySelector('.bubble'), 3300, 500);
  }

  return { svg, choreograph };
}
