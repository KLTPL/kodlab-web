// The Lab's plates are dealt like cards. Where all seven fit one screen they wait in a pile under the heading, already
// there as the slide comes in, and fly out to their places once it has arrived (arrivals.js), the top one first. The
// pile lies where its bottom plate belongs, so that one only straightens up. On a phone the plates lie side by side on a
// track, one to a screen: the pile lies on the first one's place and the others fly off to the right, the furthest first,
// which also says where the rest are. Screens in between show the plates two at a time, and there they come into focus
// instead (reveal.js); so with reduced motion.
// Styles: src/styles/site-lab.css.

import { entrance } from './arrivals.js';
import { calm, phone, play, wait } from './motion/live.js';
import { springEasing } from './motion/spring.js';

/** Seven plates on one screen: as in site-lab.css. */
const wide = matchMedia('(width >= 75rem)');
const dealt = () => !calm.matches && (wide.matches || phone.matches);
const FLIGHT = springEasing({ response: 0.66, damping: 0.8 });
const STAGGER = 105;
/** The share of the flight after which a plate is in its place, but for the last of the spring. */
const LANDED = 0.5;
/** How each plate lies in the pile: degrees, and px off its middle. */
const LIE = [[-7, 4, -6], [5, -8, 4], [-3, 9, 7], [8, -4, -9], [-6, 7, 3], [3, -9, -4], [-4, 0, 0]];
const size = () => (phone.matches ? 0.86 : 0.8);

export function mountDeal(list) {
  const cards = [...list.children];
  let pile = null; // the plates from the top of the pile down, while they lie in it
  let landings = new Map(); // plate -> { promise, land }

  /** Gathers the plates, or moves the pile to where it belongs now. */
  function gather() {
    const bottom = cards.reduce((a, b) => (b.offsetLeft < a.offsetLeft ? b : a));
    const others = cards.filter((card) => card !== bottom);
    pile = [...(phone.matches ? others.reverse() : others), bottom];
    list.classList.add('has-pile');
    for (const [index, card] of pile.entries()) {
      const [turn, x, y] = LIE[index % LIE.length];
      card.style.transform = `translate(${bottom.offsetLeft - card.offsetLeft + x}px, ${bottom.offsetTop - card.offsetTop + y}px) rotate(${turn}deg) scale(${size()})`;
      card.style.zIndex = pile.length - index;
      card.classList.add('is-card');
    }
  }

  function rest(card) {
    card.style.removeProperty('transform');
    card.style.removeProperty('z-index');
    card.classList.remove('is-card');
  }

  function spread() {
    pile = null;
    list.classList.remove('has-pile');
    for (const card of cards) rest(card);
    for (const { land } of landings.values()) land();
  }

  function rewind() {
    spread();
    if (!dealt()) return;
    landings = new Map(cards.map((card) => {
      let land;
      const promise = new Promise((resolve) => { land = resolve; });
      return [card, { promise, land }];
    }));
    gather();
  }

  async function deal(signal) {
    if (!pile) return;
    const flights = pile.map(async (card, index) => {
      const from = card.style.transform;
      const delay = index * STAGGER;
      card.style.removeProperty('transform');
      await Promise.all([
        play(card, [{ transform: from }, { transform: 'none' }], { ...FLIGHT, delay, fill: 'backwards' }, signal),
        wait(delay + FLIGHT.duration * LANDED, signal).then(() => {
          card.classList.remove('is-card');
          landings.get(card).land();
        }),
      ]);
      rest(card);
    });
    pile = null;
    await Promise.all(flights);
    list.classList.remove('has-pile');
  }

  entrance(list.closest('section'), { share: 0.97, play: deal, rewind, clear: spread });

  new ResizeObserver(() => { if (pile) gather(); }).observe(list);
  for (const query of [wide, phone, calm]) query.addEventListener('change', () => { if (pile) spread(); });

  /** Resolves once the plate lies in its place. */
  return (card) => landings.get(card)?.promise;
}
