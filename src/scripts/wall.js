// The poster wall, on desktop and on phones: step back and every slide hangs on one wall, the real slides, still running;
// pick one and walk up to it. On desktop it takes the place of links to the sections: the button in the corner comes once
// the visitor has moved on from the hero, so at first there is one way through the page, down. The 0 key does the same as
// the button. On a phone its button stands in the top corner, which the slides leave free.
// A slide not yet visited hangs as it waits, before its entrance, which plays when the visitor walks up to it
// (arrivals.js): nothing is missed by looking at the wall first.
// Its links are the navigation's own, one over each poster, with its name on the wall below it like a museum label.
// A dot before the name marks a slide the visitor has not been to (wall-visits.js).
// The camera: wall-camera.js. The posters: wall-posters.js. Styles: src/styles/site-wall.css.

import { hold } from './arrivals.js';
import { topOf } from './jump.js';
import { calm, onEnd, phone, scroller, slides, story, whileBuilt } from './motion/live.js';
import { atRest, DESKTOP } from './slides.js';
import { createCamera } from './wall-camera.js';
import { createPosters } from './wall-posters.js';
import { watchVisits } from './wall-visits.js';

const root = document.documentElement;
/** Tablets have slides taller than their screen, and links to them. */
const hangs = matchMedia(`${DESKTOP}, ${phone.media}`);
/** How long a flight waits before it moves, in ms: the browser paints the posters at the size they will have meanwhile. */
const READY = 70;
const ICON = '<svg viewBox="0 0 20 13" aria-hidden="true"><path d="M0 0h6v6H0zM7 0h6v6H7zM14 0h6v6h-6zM0 7h6v6H0zM7 7h6v6H7zM14 7h6v6h-6z"/></svg>';

/** `nav` is the hero's navigation: its section links name the posters, its `data-wall` names the button. */
export function mountWall(nav) {
  whileBuilt((live) => {
    let mounted = null;
    const update = () => {
      if (hangs.matches === Boolean(mounted)) return;
      mounted?.abort(new DOMException('No room for the wall', 'AbortError'));
      mounted = hangs.matches ? new AbortController() : null;
      if (mounted) create(nav, AbortSignal.any([live, mounted.signal]));
    };
    hangs.addEventListener('change', update, { signal: live });
    update();
  });
}

/** Resolves once a page that a finger has set going stands still. */
async function atStop() {
  const frame = () => new Promise(requestAnimationFrame);
  let last;
  do {
    last = scroller().scrollTop;
    await frame();
    await frame();
  } while (scroller().scrollTop !== last);
}
const jumpTo = (top) => scroller().scrollTo({ top, behavior: 'instant' });
/** The wall is up, or down again (bar-color.js). */
const tell = () => document.dispatchEvent(new Event('kodlab:wall'));

function create(nav, signal) {
  const nodes = slides();
  const footer = document.querySelector('.footer');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'wall-button';
  button.setAttribute('aria-label', nav.dataset.wall);
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = ICON;
  const back = document.createElement('div');
  back.className = 'wall-back';
  back.setAttribute('aria-hidden', 'true');
  back.append(document.createElement('canvas'));
  const labels = document.createElement('nav');
  labels.className = 'wall';
  labels.setAttribute('aria-label', nav.dataset.wall);
  const names = new Map([...nav.querySelectorAll('a[href^="#"]')].map((link) => [link.hash.slice(1), link.textContent]));
  const links = nodes.map((node) => {
    const link = document.createElement('a');
    link.href = `#${node.id}`;
    link.innerHTML = '<span></span>';
    // The hero has no link to itself: its label is the name on it.
    link.firstElementChild.textContent = names.get(node.id) ?? node.querySelector('h1').textContent;
    labels.append(link);
    return link;
  });
  document.body.append(button);
  const visits = watchVisits(signal);

  const camera = createCamera();
  const posters = createPosters(nodes, footer, back.firstElementChild);
  let hung = false; // the slides are posters, on the wall or on the way
  let open = false; // the wall is where the camera is, or is going
  let current = 0;
  let flight = null;
  let release = null;
  let stilling = 0;

  /** From wherever the camera is to its target, by way of poster `index`. Resolves true there, false if another flight took over. */
  async function fly(index) {
    const { frames, duration } = camera.flight();
    flight = posters.fly(frames, { duration, delay: READY }, index);
    const mine = flight;
    // What shows once the animations are over.
    posters.place(frames.at(-1));
    await Promise.all(mine.map(({ finished }) => finished)).catch((error) => { if (error.name !== 'AbortError') throw error; });
    if (flight !== mine) return false;
    land();
    camera.arrive();
    return true;
  }
  function land() {
    for (const animation of flight) animation.cancel();
    flight = null;
  }
  /** Brings the camera to where the running flight has got to, and ends that flight. */
  function interrupt() {
    if (!flight) return;
    const elapsed = Math.max(...flight.map(({ currentTime }) => currentTime ?? 0));
    camera.advance(Math.max(0, elapsed - READY) / 1000);
    land();
  }

  function hang() {
    current = Math.max(0, nodes.findLastIndex((node) => node.getBoundingClientRect().top <= innerHeight / 2));
    release = hold();
    hung = true;
    // The one in view counts, however short the stop.
    visits.visit(current);
    for (const [index, link] of links.entries()) {
      const isNew = !visits.has(index);
      link.classList.toggle('is-new', isNew);
      if (isNew) link.setAttribute('aria-label', `${link.textContent}, ${nav.dataset.unvisited}`);
      else link.removeAttribute('aria-label');
    }
    // The scrollbar goes, and leaves its room, or everything would shift.
    root.style.scrollbarGutter = innerWidth > root.clientWidth ? 'stable' : '';
    root.classList.add('has-wall');
    document.body.append(back, labels);
    posters.hang(current);
    camera.wall = posters.fit;
    camera.stand(posters.at(current));
    layLinks();
    tell();
  }
  /**
   * On the wall the slides are pictures: nothing in them can be pressed or focused. Set once the camera flies, which the
   * browser does by itself: it means working out the style of everything on the page again.
   */
  function still(on) {
    clearTimeout(stilling);
    stilling = setTimeout(() => {
      for (const node of [document.querySelector('.intro'), document.querySelector('#strona')]) node.inert = on;
    }, 120);
  }
  function layLinks() {
    for (const [index, link] of links.entries()) {
      for (const [side, value] of Object.entries(posters.box(index))) link.style[side] = `${value}px`;
    }
  }
  function takeDown() {
    if (!hung) return;
    interrupt();
    hung = false;
    open = false;
    // First, or the posters would glide to their places in the page.
    root.classList.remove('is-on-wall');
    posters.takeDown();
    back.remove();
    labels.remove();
    root.classList.remove('has-wall');
    root.style.removeProperty('scrollbar-gutter');
    button.setAttribute('aria-expanded', 'false');
    clearTimeout(stilling);
    for (const node of [document.querySelector('.intro'), document.querySelector('#strona')]) node.inert = false;
    // The posters are slides again from the next frame on, and only the frame after knows which of them is in view.
    const letGo = release;
    requestAnimationFrame(() => {
      tell();
      requestAnimationFrame(letGo);
    });
  }

  async function stepBack(byKeyboard) {
    await (phone.matches ? atStop() : atRest());
    if (signal.aborted || open) return;
    interrupt();
    open = true;
    button.setAttribute('aria-expanded', 'true');
    if (!hung) hang();
    camera.back();
    still(true);
    links[current].focus({ preventScroll: true, focusVisible: byKeyboard });
    if (calm.matches) {
      camera.arrive();
      posters.place(camera.view());
    } else if (!await fly(current)) return;
    root.classList.add('is-on-wall');
    choose(byKeyboard ? current : links.findIndex((link) => link.matches(':hover')));
  }

  async function walkUp(index, focus) {
    if (!open) return;
    open = false;
    if (root.classList.contains('is-on-wall')) posters.readLifts();
    root.classList.remove('is-on-wall');
    interrupt();
    camera.approach(posters.at(index));
    still(false);
    if (!calm.matches && !await fly(index)) return;
    const top = posters.scrollOf(index);
    takeDown();
    jumpTo(top);
    focus(index);
  }
  const toButton = () => button.focus({ preventScroll: true, focusVisible: false });
  /** As the browser does after a link to a section: the next Tab goes on from there. */
  const toSlide = (index) => {
    nodes[index].tabIndex = -1;
    nodes[index].focus({ preventScroll: true, focusVisible: false });
  };

  /** Raises the poster under the pointer or the keyboard's focus. */
  function choose(index) {
    if (!root.classList.contains('is-on-wall')) return;
    posters.raise(index);
    posters.place(camera.view());
  }

  const toggle = (byKeyboard) => story(signal, () => (open ? walkUp(current, toButton) : stepBack(byKeyboard)));
  button.addEventListener('click', (event) => toggle(event.detail === 0));
  // The slides become layers of their own as soon as the pointer comes near: the first frame is then ready.
  button.addEventListener('pointerenter', () => root.classList.add('is-near-wall'));
  button.addEventListener('pointerleave', () => root.classList.remove('is-near-wall'));
  for (const [index, link] of links.entries()) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation(); // not a jump (jump.js)
      story(signal, () => walkUp(index, toSlide));
    });
    link.addEventListener('pointerenter', () => {
      // One poster at a time: the keys go on from here.
      if (open) link.focus({ preventScroll: true, focusVisible: false });
      choose(index);
    });
    link.addEventListener('pointerleave', () => choose(-1));
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) choose(index); });
  }

  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, textarea')) return;
    if (event.key === '0') toggle(true);
    else if (!hung || ['Tab', 'Enter'].includes(event.key)) return;
    else if (event.key === 'Escape') story(signal, () => walkUp(current, toButton));
    else {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -posters.columns, ArrowDown: posters.columns }[event.key];
      const next = links.indexOf(document.activeElement) + step;
      if (step && open) links[next]?.focus({ preventScroll: true, focusVisible: true });
      // Space presses the button, and nothing on a link.
      if (event.key === ' ' && event.target === button) return;
    }
    // The slides behind must not move (slides.js).
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, signal });
  addEventListener('wheel', (event) => {
    if (!hung || event.ctrlKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, passive: false, signal });
  // A new size lays every slide out anew, which has to happen on the page, not on the wall.
  addEventListener('resize', () => {
    if (!hung) return;
    takeDown();
    jumpTo(topOf(nodes[current]));
  }, { signal });

  // The button's colour is the text's on whatever slide lies under it. Over the footer it makes room for the page's
  // corner (peel.js), and on a phone for the one headline that runs into its own.
  let line = null;
  const watch = () => {
    line?.disconnect();
    const taken = phone.matches ? [footer, document.querySelector('#o-mnie')] : [footer];
    line = new IntersectionObserver((entries) => {
      for (const { target } of entries.filter(({ isIntersecting }) => isIntersecting)) {
        button.classList.toggle('is-away', taken.includes(target));
        if (!taken.includes(target)) button.style.color = getComputedStyle(target).color;
        // On desktop slides.js says so.
        if (phone.matches && target !== nodes[0]) root.classList.add('has-moved');
      }
    }, { rootMargin: phone.matches ? `-23px 0px -${innerHeight - 24}px` : `-${innerHeight - 24}px 0px -23px` });
    for (const node of [...nodes, footer]) line.observe(node);
  };
  watch();
  addEventListener('resize', watch, { signal });

  onEnd(signal, () => {
    takeDown();
    line.disconnect();
    button.remove();
    root.classList.remove('is-near-wall');
  });
}
