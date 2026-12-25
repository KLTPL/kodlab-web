// The Lab drawings' choreography: Web Animations on the SVG's own elements, written as absolute times.
// A drawing's markup is its last frame; each track starts from where it says and ends on the element's own style,
// so a drawing that never plays (reduced motion, or before the script runs) still shows the whole story's result.
// While the timeline waits, every element shows its first frame as plain style: a paused animation would do too, but it
// keeps its element a layer of its own, and the plates have a hundred of them between them, waiting most of the time.

export const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
export const EASE_OUT = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
export const EASE_IN = 'cubic-bezier(0.5, 0, 0.75, 0)';

/** Parses one drawing's markup into an <svg> element. The markup is the site's own, never user input. */
export function svgFrom(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  const svg = template.content.firstElementChild;
  if (!(svg instanceof SVGSVGElement)) throw new Error('Lab model markup must be one <svg>.');
  return svg;
}

export function createTimeline() {
  const tracks = [];
  const held = []; // [element, property, its own inline value]
  let animations = [];

  /** Takes the first frame's styles back off. */
  function letGo() {
    for (const [el, property, own] of held.splice(0).reverse()) el.style[property] = own;
  }

  /**
   * One element's moves as [ms, keyframe] pairs, in order. The last keyframe should match the element's own style,
   * which is where it rests once the timeline ends; an empty last keyframe ({}) means exactly that.
   * `easing` runs between each pair unless a keyframe sets its own.
   * One track per element and property: a second track on the same property would cover the first while it waits.
   */
  function track(el, steps, easing = EASE) {
    const start = steps[0][0];
    const span = Math.max(1, steps.at(-1)[0] - start);
    const keyframes = steps.map(([t, frame]) => ({ easing, ...frame, offset: (t - start) / span }));
    tracks.push([el, keyframes, { delay: start, duration: span, fill: 'backwards' }]);
    for (const [property, value] of Object.entries(steps[0][1])) {
      if (property === 'easing') continue;
      held.push([el, property, el.style[property]]);
      el.style[property] = value;
    }
  }

  /** Grows an element in from nothing around its own centre (it needs the .pop class for that). */
  function pop(el, at, duration = 450) {
    track(el, [[at, { opacity: 0, scale: 0.2 }], [at + duration, {}]], EASE_OUT);
  }

  /** Strokes a path in from its start. It needs pathLength="1" and the .ink class. */
  function draw(el, at, duration, easing = EASE) {
    track(el, [[at, { strokeDashoffset: 1.5 }], [at + 1, { strokeDashoffset: 1 }], [at + duration, {}]], easing);
  }

  function fadeIn(el, at, duration = 300) {
    track(el, [[at, { opacity: 0 }], [at + duration, {}]]);
  }

  return {
    track,
    pop,
    draw,
    fadeIn,
    play() {
      // Filling backwards, the animations hold the first frame from here on, each until its own turn.
      animations = tracks.map(([el, keyframes, options]) => el.animate(keyframes, options));
      letGo();
    },
    /** Resolves when every track has ended; rejects with an AbortError if the timeline is cancelled first. */
    get finished() {
      return Promise.all(animations.map((animation) => animation.finished));
    },
    /** Straight to the last frame. */
    finish() {
      for (const animation of animations) animation.finish();
    },
    cancel() {
      letGo();
      for (const animation of animations) animation.cancel();
    },
  };
}
