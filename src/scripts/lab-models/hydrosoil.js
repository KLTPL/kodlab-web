// HydroSoil: a field in cross-section. Rain falls, the water gathers in the field's hollows instead of running off,
// and the sun comes out over two full ponds and standing crops.

import { svgFrom } from '../lab-timeline.js';

// The field runs on flat past both edges, for windows wider than the drawing.
const GROUND = 'M-200 92 H0 C20 92 34 96 48 108 C62 122 76 150 100 150 C124 150 138 104 165 104 '
  + 'C190 104 206 146 238 146 C262 146 280 100 300 98 C308 97 314 96 320 96 H520';
// Stalks of wheat on the high ground: x and the ground's height there.
const CROPS = [[-40, 92], [-28, 92], [12, 92], [24, 93], [36, 96], [152, 106], [165, 104], [178, 106], [288, 100], [300, 98], [312, 96], [352, 96], [364, 96]];
// Each pond: the water's level, how deep its hollow goes below it, and the span it may fill.
const PONDS = [{ level: 126, depth: 26, x: 30, w: 140 }, { level: 129, depth: 19, x: 168, w: 140 }];
const DROPS = 20;
const CLOUD = 'M0 26 H60 A10 10 0 0 0 58 7 A14 14 0 0 0 32 -1 A17 17 0 0 0 2 8 A10 10 0 0 0 0 26 Z';

/** Spreads the drops evenly but not in rows. */
function drops() {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: DROPS }, (_, i) => {
    const x = 50 + (i / DROPS) * 200 + random() * 12;
    const y = 52 + random() * 16;
    return `<path class="drop" d="M${x.toFixed(1)} ${y.toFixed(1)} l-3 9" />`;
  }).join('');
}

function crop([x, y]) {
  return `<path d="M${x} ${y} v-15 M${x} ${y - 7} l-4 -4 M${x} ${y - 11} l4 -4 M${x} ${y - 15} v-3" />`;
}

function pond({ level, x, w }, index) {
  const ripples = `M${x + 52 + index * 20} ${level + 7} h10 M${x + 70 + index * 18} ${level + 12} h7`;
  return `<g class="pond"><rect class="water" x="${x}" y="${level}" width="${w}" height="${200 - level}" />`
    + `<path class="faint" d="${ripples}" /></g>`;
}

export default function hydrosoil() {
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      <defs>
        <clipPath id="lab-hydro-air"><path d="${GROUND} V-100 H-200 Z" /></clipPath>
        <clipPath id="lab-hydro-soil"><path d="${GROUND} V300 H-200 Z" /></clipPath>
        <pattern id="lab-hydro-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path class="hatch" d="M0 0 V8" />
        </pattern>
      </defs>
      <rect class="soil" clip-path="url(#lab-hydro-soil)" x="-200" width="720" height="300" fill="url(#lab-hydro-hatch)" />
      <g clip-path="url(#lab-hydro-air)">${PONDS.map(pond).join('')}</g>
      <path d="${GROUND}" />
      <g class="crops">${CROPS.map(crop).join('')}</g>
      <g class="rain">${drops()}</g>
      <path class="cloud ghost" d="${CLOUD}" transform="translate(56 22)" />
      <path class="cloud ghost" d="${CLOUD}" transform="translate(186 28) scale(0.8)" />
      <g class="sun pop" transform="translate(270 48)">
        <circle r="10" />
        <path d="M0 -16 v-5 M0 16 v5 M-16 0 h-5 M16 0 h5 M-11.3 -11.3 l-3.5 -3.5 M11.3 11.3 l3.5 3.5 M-11.3 11.3 l-3.5 3.5 M11.3 -11.3 l3.5 -3.5" />
      </g>
    </svg>`);

  function choreograph(tl) {
    for (const [index, cloud] of svg.querySelectorAll('.cloud').entries()) {
      const at = index * 150;
      tl.track(cloud, [[at, { opacity: 0, translate: '0 -14px' }], [at + 500, { opacity: 1, translate: '0 0' }],
        [2300, { opacity: 1, translate: '0 0' }], [2800, { opacity: 0, translate: '0 -8px' }]]);
    }
    // Three falls per drop, each from its own start: a drop falls 60 units and fades out at the bottom.
    for (const [index, drop] of svg.querySelectorAll('.drop').entries()) {
      const steps = [];
      for (let fall = 0; fall < 3; fall += 1) {
        const at = 350 + ((index * 137) % 400) + fall * 560;
        steps.push([at, { opacity: 0, translate: '0 0' }], [at + 80, { opacity: 0.9, translate: '-1px 6px' }],
          [at + 480, { opacity: 0.9, translate: '-10px 60px' }], [at + 540, { opacity: 0, translate: '-11px 66px' }]);
      }
      tl.track(drop, steps, 'linear');
    }
    for (const [index, el] of svg.querySelectorAll('.pond').entries()) {
      const at = 800 + index * 250;
      tl.track(el, [[at, { translate: `0 ${PONDS[index].depth}px` }], [at + 1700, {}]], 'cubic-bezier(0.3, 0, 0.4, 1)');
    }
    tl.pop(svg.querySelector('.sun'), 2650, 600);
  }

  return { svg, choreograph };
}
