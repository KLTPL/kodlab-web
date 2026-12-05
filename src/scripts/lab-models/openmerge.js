// OpenMerge: a project's history as a line. A reward is locked in at the start; a fix branches off, two reviewers
// tick it, it joins the main line again, and the reward unlocks and travels to the person who wrote it.

import { svgFrom } from '../lab-timeline.js';

const MAIN = 150;
const BRANCH = 96;
const COIN_FROM = [40, 98];
const COIN_TO = [282, 104];

const dot = (x, y, extra = '') => `<circle class="commit ${extra}" cx="${x}" cy="${y}" r="6" />`;
const check = (x, y) => `<g transform="translate(${x} ${y})"><g class="pop check"><circle r="11" /><path d="M-5 0.5 l3.5 3.5 l6.5 -7.5" /></g></g>`;

export default function openmerge() {
  const svg = svgFrom(`
    <svg viewBox="0 0 320 200">
      <path d="M14 ${MAIN} H306" />
      <path class="out ink" pathLength="1" d="M84 ${MAIN} C106 ${MAIN} 102 ${BRANCH} 124 ${BRANCH} H210" />
      <path class="back ink" pathLength="1" d="M210 ${BRANCH} C232 ${BRANCH} 228 ${MAIN} 250 ${MAIN}" />
      ${dot(40, MAIN)}${dot(84, MAIN)}
      ${dot(140, BRANCH, 'pop')}${dot(180, BRANCH, 'pop')}${dot(250, MAIN, 'pop merge')}
      ${check(140, 56)}${check(180, 56)}
      <g class="person pop" transform="translate(282 52)">
        <circle cy="-14" r="9" />
        <path d="M-17 18 C-17 -2 17 -2 17 18" />
      </g>
      <circle class="lock pop ghost" cx="${COIN_FROM[0]}" cy="${COIN_FROM[1]}" r="17" />
      <g transform="translate(${COIN_TO[0]} ${COIN_TO[1]})">
        <g class="coin pop"><circle class="solid" r="10" /><circle class="cut" r="5.5" /></g>
      </g>
    </svg>`);

  function choreograph(tl) {
    const from = `${COIN_FROM[0] - COIN_TO[0]}px ${COIN_FROM[1] - COIN_TO[1]}px`;
    const arc = `${(COIN_FROM[0] - COIN_TO[0]) / 2}px -58px`;
    // The reward appears and is locked in.
    tl.track(svg.querySelector('.coin'), [
      [0, { translate: from, scale: 0.2, opacity: 0 }],
      [450, { translate: from, scale: 1, opacity: 1 }],
      [2550, { translate: from, scale: 1, opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' }],
      [2900, { translate: arc, scale: 1.15, opacity: 1, easing: 'cubic-bezier(0.4, 0, 0.7, 1)' }],
      [3250, {}],
    ]);
    tl.track(svg.querySelector('.lock'), [[200, { opacity: 0, scale: 0.6 }], [600, { opacity: 1, scale: 1 }],
      [2350, { opacity: 1, scale: 1 }], [2600, { opacity: 0, scale: 1.4 }]]);
    // The fix: out along a branch, two commits, two ticks, back into the main line.
    tl.draw(svg.querySelector('.out'), 650, 650);
    const [first, second, merge] = svg.querySelectorAll('.commit.pop');
    tl.pop(first, 950);
    tl.pop(second, 1200);
    const [tick, tock] = svg.querySelectorAll('.check');
    tl.pop(tick, 1450);
    tl.pop(tock, 1700);
    tl.draw(svg.querySelector('.back'), 2000, 350);
    tl.pop(merge, 2300);
    tl.track(svg.querySelector('.person'), [[3200, { scale: 1 }], [3350, { scale: 1.08 }], [3600, {}]]);
  }

  return { svg, choreograph };
}
