// What hangs on the poster wall (wall.js): the slides themselves, three by two, each a screen tall. The one the visitor
// comes from hangs as they left it, scrolled as it was and with the footer in it if that was in view, so stepping back
// starts from exactly what is on screen. The other posters come out of the wall's grey as the camera draws back, and go
// back into it as it draws near: only the one it flies to is ever large, so only that one is painted at full size.
// The shadows are one small canvas scaled up: blurred edges need no more, and the compositor moves it like a picture.

import { topOf } from './jump.js';
import { scroller } from './motion/live.js';

const COLUMNS = 3;
const ROWS = 2;
/** Of the screen's width: around the wall, and between the posters. */
const [MARGIN, GAP] = [0.045, 0.03];
/** The least between the rows, in px: a poster's name, and the focus ring of the one below it. */
const ROW_GAP = 58;
const LIFT = 0.045;
/** Between these zooms the other posters come out of the grey. */
const [HIDDEN, CLEAR] = [0.55, 0.9];
/** The shadows, in px at full size, and how much smaller they are drawn. */
const SHADOW = { y: 56, blur: 120, alpha: 0.32, room: 260, by: 8 };

export function createPosters(nodes, footer, canvas) {
  let posters = [];
  let size = { width: 0, height: 0 };
  let fit = { scale: 1, x: 0, y: 0 };
  let near = 0; // the poster the camera comes from or flies to
  let scrolled = 0; // how far the page is, which stands still behind the wall

  /** How much of the other posters shows in a view. */
  function clarity({ z }) {
    const t = Math.min(1, Math.max(0, (z - HIDDEN) / (CLEAR - HIDDEN)));
    return t * t * (3 - 2 * t);
  }

  const every = (use) => {
    for (const poster of posters) for (const piece of poster.pieces) use(piece, poster);
  };

  /** Reads the page. `current` is the poster in view. */
  function measure(current) {
    scrolled = scroller().scrollTop;
    size = { width: document.documentElement.clientWidth, height: innerHeight };
    const { width, height } = size;
    const [margin, gap] = [width * MARGIN, width * GAP];
    const rowGap = Math.max(gap, ROW_GAP);
    const scale = Math.min((width - 2 * margin - (COLUMNS - 1) * gap) / COLUMNS / width, (height - 2 * margin - (ROWS - 1) * rowGap) / ROWS / height);
    fit = {
      scale,
      x: (width - (COLUMNS * width * scale + (COLUMNS - 1) * gap)) / 2,
      y: (height - (ROWS * height * scale + (ROWS - 1) * rowGap)) / 2,
    };
    posters = nodes.map((node, index) => {
      const top = topOf(node);
      const last = index === nodes.length - 1;
      const room = Math.max(0, node.offsetHeight + (last ? footer.offsetHeight : 0) - height);
      const start = index === current ? Math.min(Math.max(0, scrolled - top), room) : 0; // where on the slide its poster begins
      const pieces = [{ node, top, below: Math.max(0, node.offsetHeight - height - start) }];
      if (last && start + height > node.offsetHeight + 1) pieces.push({ node: footer, top: topOf(footer), below: 0 });
      const [col, row] = [index % COLUMNS, Math.floor(index / COLUMNS)];
      return { top, start, pieces, at: { x: col * (width + gap / scale), y: row * (height + rowGap / scale) }, lift: 0 };
    });
  }

  /** Where a piece of a poster stands in a view of the wall, as a transform of the slide in the page. */
  function transform({ top }, poster, { z, s, tx, ty }) {
    const lift = 1 + poster.lift * z;
    const x = tx + s * poster.at.x - ((lift - 1) * s * size.width) / 2;
    const y = ty + s * poster.at.y - ((lift - 1) * s * size.height) / 2 + s * lift * (top - poster.top - poster.start);
    return `translate(${x.toFixed(3)}px, ${(y - (top - scrolled)).toFixed(3)}px) scale(${(s * lift).toFixed(6)})`;
  }
  const shade = ({ s, tx, ty }) => `translate(${(tx - s * SHADOW.room).toFixed(3)}px, ${(ty - s * SHADOW.room).toFixed(3)}px) scale(${(s * SHADOW.by).toFixed(6)})`;

  function drawShadows() {
    const { room, by, y, blur, alpha } = SHADOW;
    const last = posters.at(-1).at;
    canvas.width = (last.x + size.width + 2 * room) / by;
    canvas.height = (last.y + size.height + 2 * room) / by;
    const pen = canvas.getContext('2d');
    // Only the shadows: what casts them stands beside the canvas, and none lies under a poster, or it would show through
    // while the poster comes out of the grey.
    const beside = canvas.width;
    Object.assign(pen, { shadowColor: `rgb(0 0 0 / ${alpha})`, shadowBlur: blur / by, shadowOffsetX: beside, shadowOffsetY: y / by });
    const boxes = posters.map(({ at }) => [(at.x + room) / by, (at.y + room) / by, size.width / by, size.height / by]);
    for (const [left, top, width, height] of boxes) pen.fillRect(left - beside, top, width, height);
    for (const [left, top, width, height] of boxes) pen.clearRect(left + 1, top + 1, width - 2, height - 2);
  }
  /**
   * One animation over the part of `frames` in which `shows` is above 0, after `delay` ms. It has no end delay: with one,
   * Chrome would not leave it to its compositor.
   */
  function animate(node, frames, { duration, delay }, transformAt, shows) {
    const first = Math.max(0, frames.findIndex((view) => shows(view) > 0) - 1);
    const last = Math.min(frames.length - 1, frames.findLastIndex((view) => shows(view) > 0) + 1);
    const step = duration / (frames.length - 1);
    const keyframes = frames.slice(first, last + 1).map((view) => ({ transform: transformAt(view), opacity: shows(view) }));
    // What comes into view on the way waits unseen where it will hang: the browser paints only what is on screen.
    if (first > 0) keyframes.unshift({ transform: transformAt(frames.at(-1)), opacity: 0, offset: 0 }, { ...keyframes[0], offset: 0.001 });
    return node.animate(keyframes, { delay: delay + first * step, duration: Math.max(1, (last - first) * step), fill: 'both' });
  }

  return {
    get fit() { return fit; },
    count: nodes.length,
    columns: COLUMNS,
    /** Where a poster hangs, in the wall's own px, and where its slide has to be scrolled to stand there. */
    at: (index) => posters[index].at,
    scrollOf: (index) => posters[index].top + posters[index].start,
    /** A poster's box on screen before the whole wall. */
    box(index) {
      const { x, y } = posters[index].at;
      return { left: fit.x + x * fit.scale, top: fit.y + y * fit.scale, width: size.width * fit.scale, height: size.height * fit.scale };
    },
    hang(current) {
      measure(current);
      drawShadows();
      every(({ node, below }, { start, pieces }) => {
        const above = node === pieces[0].node ? start : 0;
        if (above || below) node.style.clipPath = `inset(${above}px 0 ${below}px)`;
        else node.style.removeProperty('clip-path');
        node.classList.add('is-poster');
      });
    },
    place(view) {
      every((piece, poster) => {
        piece.node.style.transform = transform(piece, poster, view);
        piece.node.style.opacity = poster === posters[near] ? '' : clarity(view);
      });
      canvas.style.transform = shade(view);
      canvas.style.opacity = clarity(view);
    },
    /** The same as animations over `frames`, to or from poster `index`. `timing` is their `duration` and `delay`, in ms. */
    fly(frames, timing, index) {
      near = index;
      const animations = [];
      every((piece, poster) => animations.push(animate(piece.node, frames, timing, (view) => transform(piece, poster, view), poster === posters[near] ? () => 1 : clarity)));
      animations.push(animate(canvas, frames, timing, shade, clarity));
      return animations;
    },
    /** Raises one poster off the wall, or none (-1). */
    raise(index) {
      for (const [each, poster] of posters.entries()) poster.lift = each === index ? LIFT : 0;
    },
    /** Takes the lifts from how the posters look right now: on their way up or down. */
    readLifts() {
      for (const poster of posters) {
        const { a } = new DOMMatrixReadOnly(getComputedStyle(poster.pieces[0].node).transform);
        poster.lift = Math.max(0, a / fit.scale - 1);
      }
    },
    takeDown() {
      every(({ node }) => {
        node.classList.remove('is-poster');
        for (const property of ['transform', 'clip-path', 'opacity']) node.style.removeProperty(property);
      });
      posters = [];
    },
  };
}
