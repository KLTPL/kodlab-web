// The Oferta drawing (src/components/OfferArt.astro). Once the page is built and most of the slide is on screen,
// a pencil draws the line and the drawings on it stroke by stroke, lifting between strokes, and stays where the line
// ends. Leaving the slide through its bottom edge wipes the drawing, so it is drawn again on the way back down.
// The route: src/scripts/offer-art-layout.js. Styles: src/styles/site-offer-art.css.

import { layoutArt, PENCIL } from './offer-art-layout.js';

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
    headingRight: Math.max(...heading.map((r) => r.right)),
    // Archivo's ascent is 0.8 of its line box.
    baseline: last.top + last.height * 0.8,
  };
}

export function mountOfferArt(art) {
  const root = document.documentElement;
  const section = art.closest('section');
  const svg = art.querySelector('svg');
  const lines = svg.querySelector('.lines');
  const pencil = svg.querySelector('.pencil');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let plan = null;
  let frame = 0;
  let state = 'idle'; // idle, drawing or done

  // Lays the strokes out for the slide's size and times them: each stroke, and the lift to the next one's start.
  function lay() {
    const layout = layoutArt(measure(section, art));
    svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    lines.replaceChildren();
    const steps = [];
    let t = 0;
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
      const duration = drawMs(length / layout.s);
      steps.push({ el, length, t0: t, t1: t + duration });
      t += duration;
      const end = el.getPointAtLength(length);
      at = [end.x, end.y];
    }
    return { steps, total: t, rest: layout.rest, size: layout.s * PENCIL };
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

  function draw() {
    plan = lay();
    pencil.style.visibility = 'visible';
    if (reduce.matches) {
      render(Infinity);
      state = 'done';
      return;
    }
    state = 'drawing';
    const start = performance.now();
    const tick = (now) => {
      render(now - start);
      if (now - start < plan.total) frame = requestAnimationFrame(tick);
      else state = 'done';
    };
    frame = requestAnimationFrame(tick);
  }

  function reset() {
    cancelAnimationFrame(frame);
    state = 'idle';
    lines.replaceChildren();
    pencil.style.visibility = '';
  }

  // The window, one pixel short at the bottom: a slide whose top edge only touches the window's bottom edge, as the
  // Oferta does at the hero's stop, would still count as on screen and never be wiped.
  const edge = { threshold: [0, 0.6], rootMargin: '0px 0px -1px 0px' };
  const observer = new IntersectionObserver(([entry]) => {
    // Only the built page has the band to draw in; and the build shows only the top of the slide, so the drawing
    // waits for the visitor to come to it.
    if (!root.classList.contains('is-built') || root.classList.contains('is-building')) return;
    if (entry.intersectionRatio >= 0.6) {
      if (state === 'idle') draw();
    } else if (!entry.isIntersecting && entry.boundingClientRect.top >= entry.rootBounds.bottom) {
      // Reset only once it has left through the bottom edge, as the list rows do (reveal.js).
      reset();
    }
  }, edge);
  observer.observe(section);
  document.addEventListener('kodlab:built', reset);
  // Without the CSS the band is hidden and has no size to lay the line out in: stop and wipe the drawing.
  document.addEventListener('kodlab:raw', reset);

  // A new size moves the columns and the heading: lay the line out again, finished.
  new ResizeObserver(() => {
    if (state === 'idle') return;
    cancelAnimationFrame(frame);
    plan = lay();
    render(Infinity);
    state = 'done';
  }).observe(section);
}
