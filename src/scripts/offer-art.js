// The Oferta drawing (src/components/OfferArt.astro). Once the visitor has come to the slide (arrivals.js), a pencil
// draws the line and the drawings on it stroke by stroke, lifting between strokes, and stays where the line ends.
// Then it is the visitor's (offer-pencil.js).
// The route: src/scripts/offer-art-layout.js, on a phone offer-art-phone.js. Styles: src/styles/site-offer-art.css.

import { entrance } from './arrivals.js';
import { layoutArt } from './offer-art-layout.js';
import { layoutPhone } from './offer-art-phone.js';
import { calm, onEnd, phone } from './motion/live.js';

const NS = 'http://www.w3.org/2000/svg';
// Durations, in ms, for a stroke or a lift of a given length in drawing units: long strokes go faster.
const PACE = 0.8;
const drawMs = (length) => PACE * (25 + 55 * (length / 100) ** 0.75);
const liftMs = (length) => PACE * (60 + length * 0.12);
const ease = (p) => 0.5 - Math.cos(Math.PI * p) / 2;

// The slide's boxes, in px from its top left corner.
function measure(section, art) {
  const box = section.getBoundingClientRect();
  const local = (r) => ({
    left: r.left - box.left,
    top: r.top - box.top,
    right: r.right - box.left,
    bottom: r.bottom - box.top,
    width: r.width,
    height: r.height,
  });
  // The heading's text, line by line: its lines are blocks, as wide as the slide.
  const heading = [];
  const range = document.createRange();
  const text = document.createTreeWalker(section.querySelector('h2'), NodeFilter.SHOW_TEXT);
  while (text.nextNode()) {
    range.selectNodeContents(text.currentNode);
    for (const rect of range.getClientRects()) if (rect.width > 0) heading.push(local(rect));
  }
  const last = heading.reduce((a, b) => (b.top > a.top ? b : a));
  return {
    width: box.width,
    height: box.height,
    pad: parseFloat(getComputedStyle(section).paddingInlineStart),
    cols: [...section.querySelectorAll('.services > div')].map((el) => local(el.getBoundingClientRect())),
    band: local(art.getBoundingClientRect()),
    // On a phone the drawings stand beside the texts, which leave them this much room.
    room: parseFloat(getComputedStyle(section.querySelector('dd')).paddingInlineEnd),
    headingRight: Math.max(...heading.map((r) => r.right)),
    // Archivo's ascent is 0.8 of its line box.
    baseline: last.top + last.height * 0.8,
  };
}

export function mountOfferArt(art) {
  const section = art.closest('section');
  const svg = art.querySelector('svg');
  const lines = svg.querySelector('.lines');
  const pencil = svg.querySelector('.pencil');
  let plan = null;
  let frame = 0;
  let state = 'idle'; // idle, drawing or done
  let drawn = () => {};

  // Lays the strokes out for the slide's size and times them: each stroke, and the lift to the next one's start.
  function lay() {
    const layout = (phone.matches ? layoutPhone : layoutArt)(measure(section, art));
    svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    lines.replaceChildren();
    const steps = [];
    let t = layout.after ?? 0;
    let at = layout.enter;
    for (const stroke of layout.strokes) {
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('d', stroke.d);
      if (stroke.thick) el.classList.add('thick');
      lines.append(el);
      const length = el.getTotalLength();
      // One dash as long as the stroke, after a gap twice as long: the offset slides it in.
      el.style.strokeDasharray = `${length} ${length * 2}`;
      el.style.strokeDashoffset = length * 1.5;
      const start = el.getPointAtLength(0);
      const gap = Math.hypot(start.x - at[0], start.y - at[1]);
      if (gap > 1) {
        const duration = liftMs(gap / layout.s);
        steps.push({ from: at, to: [start.x, start.y], arc: Math.min(20 * layout.s, gap * 0.15), t0: t, t1: t + duration });
        t += duration;
      }
      const duration = drawMs(length / layout.s) * (stroke.slow ?? 1);
      steps.push({ el, length, t0: t, t1: t + duration });
      t += duration;
      const end = el.getPointAtLength(length);
      at = [end.x, end.y];
    }
    return { steps, total: t, rest: layout.rest, size: layout.size };
  }

  // The drawing t ms in: finished strokes whole, the current one in part, the pencil on it or lifted between two.
  function render(t) {
    let tip = null;
    let lift = 0;
    let arc = 0;
    for (const step of plan.steps) {
      const p = Math.min(1, Math.max(0, (t - step.t0) / (step.t1 - step.t0)));
      if (step.el) step.el.style.strokeDashoffset = p > 0 ? step.length * (1 - ease(p)) : step.length * 1.5;
      if (tip || t >= step.t1) continue;
      if (step.el) {
        const { x, y } = step.el.getPointAtLength(step.length * ease(p));
        tip = [x, y];
      } else {
        const e = ease(p);
        tip = [step.from[0] + (step.to[0] - step.from[0]) * e, step.from[1] + (step.to[1] - step.from[1]) * e];
        lift = Math.sin(Math.PI * p);
        arc = step.arc;
      }
    }
    const [x, y] = tip ?? plan.rest;
    pencil.setAttribute('transform', `translate(${x} ${y - arc * lift}) scale(${plan.size * (1 + 0.08 * lift)})`);
  }

  /** The drawing as it ends up. */
  function finish() {
    cancelAnimationFrame(frame);
    render(Infinity);
    state = 'done';
    drawn();
  }

  /** Draws it, and resolves once it is drawn; the slide hears of it too. */
  function draw(signal) {
    plan = lay();
    pencil.style.visibility = 'visible';
    state = 'drawing';
    return new Promise((resolve) => {
      drawn = () => {
        drawn = () => {};
        resolve();
        section.dispatchEvent(new Event('kodlab:drawn'));
      };
      if (calm.matches) {
        finish();
        return;
      }
      const start = performance.now();
      const tick = (now) => {
        if (now - start >= plan.total) finish();
        else {
          render(now - start);
          frame = requestAnimationFrame(tick);
        }
      };
      frame = requestAnimationFrame(tick);
      onEnd(signal, () => cancelAnimationFrame(frame));
    });
  }

  // Without the CSS the band is hidden and has no size to lay the line out in, so the raw page wipes the drawing too.
  function wipe() {
    cancelAnimationFrame(frame);
    state = 'idle';
    lines.replaceChildren();
    pencil.style.visibility = '';
  }

  entrance(section, { share: 0.6, play: draw, rewind: wipe });

  // A new size moves the columns and the heading: lay the line out again, finished.
  new ResizeObserver(() => {
    if (state === 'idle') return;
    plan = lay();
    finish();
  }).observe(section);
}
