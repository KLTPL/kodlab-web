// Wet ink: the black of the hero's name is two plates printed over each other, link blue and active red (multiplied, they
// are exactly black). The pointer drags the wet name along; the plates give way by different amounts, so the two colours
// slip out at the edges, like a misprint, and flow back. A field of offsets moves the picture (gel.js, drawn with WebGL);
// at rest the page's own text shows. What a finger does, and a phone in the hand: ink-touch.js.
// It is fetched when a pointer first moves over the hero, or with the built page on a touch screen. Not with reduced motion.

import { context, fitCanvas, program, vertices } from '../motion/gl.js';
import { add, calm, loop, onEnd, scroller, touch, whileBuilt } from '../motion/live.js';
import { COLUMNS, makeGel, ROWS } from './gel.js';
import { touchInk } from './ink-touch.js';
import { letterPaths, readWordmark } from './read.js';

/** In name heights a second: the ink follows no faster than this, or a flick would fold a letter over itself. */
const FASTEST = 4.5;
/** Offsets under this many px are at rest. */
const STILL = 0.25;

const VERTEX = `
  layout(location = 0) in vec2 corner; out vec2 at;
  void main() { at = corner * 0.5 + 0.5; at.y = 1.0 - at.y; gl_Position = vec4(corner, 0.0, 1.0); }`;
const FRAGMENT = `
  in vec2 at; out vec4 colour;
  uniform sampler2D letters; uniform sampler2D field; uniform vec2 size; uniform vec2 part;
  void main() {
    vec2 slip = texture(field, at).rg / size;
    float blue = texture(letters, at - slip * 0.82 + part).a;
    float red = texture(letters, at - slip * 1.18 - part).a;
    vec3 plate = mix(vec3(1.0), vec3(0.0, 0.0, 0.933), blue) * mix(vec3(1.0), vec3(0.933, 0.0, 0.0), red);
    float cover = max(blue, red);
    colour = vec4(plate * cover, cover);
  }`;

export default function mountInk(intro) {
  if (calm.matches) return;
  whileBuilt((live) => {
    // Printed again whenever the name changes size.
    let run = null;
    let width = 0;
    let landed = !touch.matches;
    const observer = new ResizeObserver(() => {
      const mark = readWordmark();
      if (Math.abs(mark.width - width) < 0.5 || document.documentElement.classList.contains('has-wall')) return;
      width = mark.width;
      run?.abort();
      run = new AbortController();
      const jolt = wet(AbortSignal.any([live, run.signal]), intro, mark);
      // The name lands wet: a finger would not guess it.
      if (!landed && scroller().scrollTop < innerHeight / 2) jolt?.();
      landed = true;
    });
    observer.observe(intro.querySelector('.wordmark'));
    onEnd(live, () => observer.disconnect());
  });
}

/** Lays the wet ink over the name. Returns what jolts it, or nothing where there is no WebGL 2. */
function wet(signal, intro, mark) {
  const { h1 } = mark;
  const bleed = Math.min(150, mark.height * 0.4);
  const size = { width: mark.width + 2 * bleed, height: mark.height + 2 * bleed };
  const canvas = add(signal, intro, 'canvas', 'wet-ink');
  const density = fitCanvas(canvas, size.width, size.height);
  // It lies exactly over the name, and on phones stands on its side with it (src/styles/site-phone.css).
  const style = getComputedStyle(h1);
  Object.assign(canvas.style, { left: `${h1.offsetLeft - bleed}px`, top: `${h1.offsetTop - bleed}px`, visibility: 'hidden' });
  if (mark.turned) Object.assign(canvas.style, { rotate: style.rotate, translate: style.translate, transformOrigin: `${bleed}px ${bleed}px` });
  const gl = context(signal, canvas, { antialias: false });
  if (!gl) return null;
  const { linked, uniforms } = program(gl, VERTEX, FRAGMENT);
  const quad = vertices(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2]);
  const texture = (unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
  };
  texture(0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print(mark, canvas, bleed, density));
  texture(1);
  const gel = makeGel(size, mark.height);

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(linked);
    gl.uniform1i(uniforms.letters, 0);
    gl.uniform1i(uniforms.field, 1);
    gl.uniform2f(uniforms.size, size.width, size.height);
    const [x, y] = gel.part;
    gl.uniform2f(uniforms.part, x / 2 / size.width, y / 2 / size.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, COLUMNS, ROWS, 0, gl.RG, gl.FLOAT, gel.field);
    gl.bindVertexArray(quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Shows the wet letters in place of the page's own, which stay for screen readers and selection. */
  function show(moving) {
    canvas.style.visibility = moving ? 'visible' : 'hidden';
    h1.style.color = moving ? 'transparent' : '';
  }

  /** A place on screen, on the canvas's own way round. */
  function at(clientX, clientY) {
    const box = h1.getBoundingClientRect();
    return mark.turned ? { x: bleed + box.bottom - clientY, y: bleed + clientX - box.left } : { x: bleed + clientX - box.left, y: bleed + clientY - box.top };
  }

  let carry = null;
  const wake = loop(signal, (dt) => {
    const away = carry?.(dt) === false;
    const still = away || gel.flow(Math.min(dt, 0.025)) < STILL;
    const { hand } = gel;
    if (hand) {
      // The hand's speed fades between the events, so a pointer that stops lets the ink go.
      hand.vx *= Math.exp(-dt * 14);
      hand.vy *= Math.exp(-dt * 14);
    }
    show(!still);
    if (!still) {
      draw();
      return true;
    }
    gel.settle();
    return Boolean(hand) && Math.hypot(hand.vx, hand.vy) > 2;
  });
  onEnd(signal, () => show(false));

  let last = null;
  /** A hand that has come to (x, y) at `time` drags the ink. */
  function drag({ x, y }, time) {
    if (last && time - last.time < 120) {
      const seconds = Math.max(0.004, (time - last.time) / 1000);
      if (x > -60 && x < size.width + 60 && y > -60 && y < size.height + 60) {
        const { vx, vy } = gel.hand ?? { vx: 0, vy: 0 };
        const [dx, dy] = [(x - last.x) / seconds, (y - last.y) / seconds];
        const most = FASTEST * mark.height;
        const held = Math.tanh(Math.hypot(dx, dy) / most) * most / Math.max(1, Math.hypot(dx, dy));
        gel.hand = { x, y, vx: 0.5 * vx + 0.5 * dx * held, vy: 0.5 * vy + 0.5 * dy * held };
        wake();
      } else gel.hand = null;
    }
    last = { x, y, time };
  }
  function drop() {
    gel.hand = null;
    last = null;
  }

  addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || document.documentElement.classList.contains('has-wall')) return;
    drag(at(event.clientX, event.clientY), event.timeStamp);
  }, { signal, passive: true });
  carry = touchInk(signal, { h1, turned: mark.turned, gel, at, wake, drag, drop });

  /** A ripple from the first letter to the last. */
  return function jolt() {
    gel.ripple(bleed, bleed + mark.height / 2, 0.9, 1.5);
    wake();
  };
}

/** The name, drawn once from its outlines, with `bleed` px of room around it. */
function print(mark, { width, height }, bleed, density) {
  const drawing = document.createElement('canvas');
  Object.assign(drawing, { width, height });
  const pen = drawing.getContext('2d');
  const paths = letterPaths();
  for (const { char, x } of mark.letters) {
    pen.setTransform(mark.scale * density, 0, 0, -mark.scale * density, (x + bleed) * density, (mark.baseline + bleed) * density);
    pen.fill(paths[char], 'evenodd');
  }
  return drawing;
}
