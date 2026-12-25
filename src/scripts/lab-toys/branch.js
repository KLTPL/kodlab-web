// OpenMerge as a toy: the pointer pulls a branch out of the project's line. Each press leaves a commit where the
// branch has been pulled to; after the second both are ticked off, the branch dives back into the line, and its reward
// flies to the person who wrote it, onto their pile. Then the history moves along and a new branch can be pulled.
// On a touch screen the loose end stands out by itself: a finger takes it, and leaves the commit where it lets go.

import { clamp, loop, mix, onEnd, play, story, tween, wait } from '../motion/live.js';
import { Spring } from '../motion/spring.js';

const NS = 'http://www.w3.org/2000/svg';
const MAIN = 150;
const FORK = { x: 84, y: MAIN };
const MERGE = { x: 250, y: MAIN };
const COIN = { x: 40, y: 98 }; // where a branch's reward waits, locked
const PILE = { x: 282, y: 136, step: 6, most: 6 };
const TICK = 38; // how far above its commit a tick stands
/** Where each of the two commits may go: far enough apart, and with room for the tick above. */
const [HIGH, LOW] = [72, 130];
const BOUNDS = [[116, 184], [150, 222]];
const APART = 34;
const OUT_THERE = { x: 40, y: -30 }; // from the last commit to the loose end that waits for a finger
const POP = { duration: 420, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'both' };
const IN = [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }];
const OUT = [{ scale: 1, opacity: 1 }, { scale: 0.5, opacity: 0 }];
const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';

const dot = ({ x, y }) => `<circle class="commit pop" cx="${x}" cy="${y}" r="6" />`;
const tick = ({ x, y }) => `<g transform="translate(${x} ${y - TICK})"><g class="pop check"><circle r="11" /><path d="M-5 0.5 l3.5 3.5 l6.5 -7.5" /></g></g>`;
const coin = ({ x, y }) => `<g transform="translate(${x} ${y})"><g class="coin pop"><circle class="solid toy-coin" r="10" /><circle class="cut" r="5.5" /></g></g>`;
/** From one point of the branch to the next, level at both, as such graphs are drawn. */
const reach = (from, to) => ` C${(from.x + to.x) / 2} ${from.y} ${(from.x + to.x) / 2} ${to.y} ${to.x} ${to.y}`;
const smooth = (t) => t * t * (3 - 2 * t);

export default function branch(svg, signal, by) {
  const [person, paid] = [svg.querySelector('.person'), svg.querySelector('.coin').parentElement];
  const told = [...svg.querySelectorAll('.out, .back, .commit')];
  for (const check of svg.querySelectorAll('.check')) told.push(check.parentElement);
  told.sort((a, b) => a.classList.contains('merge') - b.classList.contains('merge'));

  const layer = document.createElementNS(NS, 'g');
  layer.innerHTML = '<path /><g class="marks"></g><g class="past"></g><g class="reward"></g><g class="pile"></g>';
  const [line, marks, past, reward, pile] = layer.children;
  svg.append(layer);

  // The branch's loose end follows the pointer on springs; with nobody pulling, it goes back to its last commit.
  const [x, y] = [new Spring({ response: 0.28, damping: 0.86, value: FORK.x }), new Spring({ response: 0.28, damping: 0.86, value: FORK.y })];
  let commits = [];
  let pointer = null;
  let held = false; // a finger has the loose end
  let merging = true;

  const ends = () => [FORK, ...commits];
  function draw() {
    const points = [...ends(), { x: x.value, y: y.value }];
    line.setAttribute('d', `M${FORK.x} ${FORK.y}${points.slice(1).map((point, index) => reach(points[index], point)).join('')}`);
    marks.querySelector('.toy-next')?.setAttribute('transform', `translate(${x.value.toFixed(2)} ${y.value.toFixed(2)})`);
  }
  const wake = loop(signal, (dt) => {
    x.step(dt);
    y.step(dt);
    draw();
    return !x.resting(0.05) || !y.resting(0.05);
  });

  /** Where the next commit would go for a pointer at `point`. */
  function spotFor(point) {
    const [from, to] = BOUNDS[commits.length];
    return { x: clamp(point.x, commits.length ? Math.max(from, commits[0].x + APART) : from, to), y: clamp(point.y, HIGH, LOW) };
  }
  /** Where the loose end belongs now. */
  function loose() {
    const last = ends().at(-1);
    if (pointer) return spotFor(pointer);
    return by.finger ? spotFor({ x: last.x + OUT_THERE.x, y: last.y + OUT_THERE.y }) : last;
  }
  function pull() {
    if (merging) return;
    const end = loose();
    [x.target, y.target] = [end.x, end.y];
    // The commit to be rides on the loose end.
    const next = marks.querySelector('.toy-next');
    const shows = pointer || by.finger;
    if (shows && !next) marks.insertAdjacentHTML('beforeend', `<g class="toy-next"><circle class="pop${by.finger ? ' commit' : ''}" r="${by.finger ? 7 : 4.5}" /></g>`);
    else if (!shows) next?.remove();
    draw();
    wake();
  }

  const pop = (node, options) => node.animate(IN, { ...POP, ...options });
  function offer() {
    reward.innerHTML = `<circle class="lock pop" cx="${COIN.x}" cy="${COIN.y}" r="17" />${coin(COIN)}`;
    pop(reward.firstElementChild, { delay: 80 });
    pop(reward.querySelector('.coin'));
  }

  function commit(spot) {
    marks.querySelector('.toy-next')?.remove();
    commits.push(spot);
    marks.insertAdjacentHTML('beforeend', dot(spot));
    pop(marks.lastElementChild);
    if (commits.length === 2) story(signal, merge);
    else pull();
  }

  async function merge() {
    merging = true;
    svg.style.cursor = '';
    [x.target, y.target] = [commits[1].x, commits[1].y];
    wake();
    for (const spot of commits) {
      await wait(260, signal);
      marks.insertAdjacentHTML('beforeend', tick(spot));
      pop(marks.lastElementChild.firstElementChild);
    }
    await wait(420, signal);
    // The loose end dives back into the line.
    x.jump(commits[1].x);
    y.jump(commits[1].y);
    await tween(420, (t) => {
      x.jump(mix(commits[1].x, MERGE.x, smooth(t)));
      y.jump(mix(commits[1].y, MERGE.y, smooth(t)));
      draw();
    }, signal);
    marks.insertAdjacentHTML('beforeend', dot(MERGE));
    pop(marks.lastElementChild);
    await pay();
    past.append(line.cloneNode(), ...marks.children);
    commits = [];
    x.jump(FORK.x);
    y.jump(FORK.y);
    draw();
    await moveOn();
  }

  /** The reward, unlocked, flies over the branch onto the pile, and its owner is glad. */
  async function pay() {
    reward.querySelector('.lock').animate(OUT, { duration: 260, easing: 'ease-out', fill: 'forwards' });
    if (pile.childElementCount === PILE.most) await spend();
    const top = { x: PILE.x, y: PILE.y - pile.childElementCount * PILE.step };
    const flying = reward.lastElementChild;
    await tween(620, (t) => {
      const go = smooth(t);
      flying.setAttribute('transform', `translate(${mix(COIN.x, top.x, go).toFixed(2)} ${(mix(COIN.y, top.y, go) - 62 * Math.sin(Math.PI * go)).toFixed(2)})`);
    }, signal);
    flying.setAttribute('transform', `translate(${top.x} ${top.y})`);
    pile.append(flying);
    reward.replaceChildren();
    await play(person, [{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }], { duration: 340, easing: 'ease-in-out' }, signal);
  }
  async function spend() {
    const coins = [...pile.children].reverse();
    await Promise.all(coins.map((node, index) => play(node.firstElementChild, OUT, { duration: 240, delay: index * 45, easing: 'ease-in', fill: 'forwards' }, signal)));
    pile.replaceChildren();
  }

  /** The history slides along until its last merge stands where the next branch begins. */
  async function moveOn() {
    const merge = past.lastElementChild;
    for (const node of past.children) {
      if (node !== merge) node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 440, easing: 'ease-in', fill: 'forwards' });
    }
    await play(past, [{ translate: '0 0' }, { translate: `${FORK.x - MERGE.x}px 0` }], { duration: 620, easing: EASE, fill: 'forwards' }, signal);
    past.innerHTML = dot(FORK);
    for (const animation of past.getAnimations()) animation.cancel();
    merging = false;
    offer();
    pull();
  }

  // The branch of the story is history already, and its reward the first on the pile.
  past.append(...told.map((node) => node.cloneNode(true)));
  pile.innerHTML = coin(PILE);
  for (const node of [...told, paid]) node.style.visibility = 'hidden';
  pile.querySelector('.coin').animate([{ translate: '0 -32px' }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' });
  draw();
  story(signal, moveOn);

  onEnd(signal, () => {
    layer.remove();
    svg.style.removeProperty('cursor');
    for (const node of [...told, paid]) node.style.removeProperty('visibility');
  });

  return {
    move(point) {
      pointer = point;
      svg.style.cursor = merging ? '' : 'pointer';
      pull();
    },
    down(point) {
      if (merging) return;
      held = by.finger;
      if (held) this.move(point);
      else commit(spotFor(point));
    },
    up(point) {
      if (!held) return;
      held = false;
      pointer = null;
      if (!merging) commit(spotFor(point));
    },
    leave() {
      pointer = null;
      pull();
    },
    /** The next commit, a little further along. */
    act() {
      if (!merging) commit(spotFor(commits.length ? { x: commits[0].x + 48, y: commits[0].y } : { x: 136, y: 96 }));
    },
    reach(point) {
      if (merging) return undefined;
      return Math.hypot(point.x - x.value, point.y - y.value) < Math.max(18, by.slack * 1.4) ? 'hold' : 'tap';
    },
    hint() {
      if (merging) return null;
      const from = loose();
      return { path: [from, spotFor({ x: from.x + 26, y: from.y - 34 })] };
    },
  };
}
