// Wet ink: the black of the hero's name is two plates printed over each other, link blue and active red (multiplied, they
// are exactly black). The pointer drags the wet name along; the plates give way by different amounts, so the two colours
// slip out at the edges, like a misprint, and flow back. A field of small springs on a coarse grid moves the picture
// (WebGL); at rest the page's own text shows. A finger does the same, sideways: up and down it scrolls.
// It is fetched when a pointer first moves over the hero. Not with reduced motion.

import { context, fitCanvas, program, vertices } from '../motion/gl.js';
import { add, calm, clamp, loop, onEnd, whileBuilt } from '../motion/live.js';
import { letterPaths, readWordmark } from './read.js';

const [COLUMNS, ROWS] = [112, 40];
/** The ink's spring back, its thickness, and how much a cell takes its neighbours along. */
const GEL = { pull: 46, drag: 5.2, spread: 900 };
const REACH = 0.26; // of the name's height
const GRIP = 0.62; // how much of the pointer's speed the ink takes on
/** In name heights a second: the ink follows no faster than this, or a flick would fold a letter over itself. */
const FASTEST = 4.5;

const VERTEX = `
  layout(location = 0) in vec2 corner; out vec2 at;
  void main() { at = corner * 0.5 + 0.5; at.y = 1.0 - at.y; gl_Position = vec4(corner, 0.0, 1.0); }`;
const FRAGMENT = `
  in vec2 at; out vec4 colour;
  uniform sampler2D letters; uniform sampler2D field; uniform vec2 size;
  void main() {
    vec2 slip = texture(field, at).rg / size;
    float blue = texture(letters, at - slip * 0.82).a;
    float red = texture(letters, at - slip * 1.18).a;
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
    const observer = new ResizeObserver(() => {
      const mark = readWordmark();
      if (Math.abs(mark.width - width) < 0.5 || document.documentElement.classList.contains('has-wall')) return;
      width = mark.width;
      run?.abort();
      run = new AbortController();
      wet(AbortSignal.any([live, run.signal]), intro, mark);
    });
    observer.observe(intro.querySelector('.wordmark'));
    onEnd(live, () => observer.disconnect());
  });
}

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
  if (!gl) return;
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

  // Each cell: how far the ink is from home (dx, dy) and how fast it moves.
  const home = new Float32Array(COLUMNS * ROWS * 2);
  const speed = new Float32Array(COLUMNS * ROWS * 2);
  const cell = { width: size.width / (COLUMNS - 1), height: size.height / (ROWS - 1) };
  let pointer = null;

  /** Moves the ink on by `dt` seconds. Returns how far from rest it is at most. */
  function flow(dt) {
    const reach = mark.height * REACH;
    const [sx, sy] = [GEL.spread / cell.width ** 2, GEL.spread / cell.height ** 2];
    const h = dt / 2;
    let most = 0;
    for (let pass = 0; pass < 2; pass += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        for (let column = 0; column < COLUMNS; column += 1) {
          const i = 2 * (row * COLUMNS + column);
          const [l, r] = [column ? i - 2 : i, column < COLUMNS - 1 ? i + 2 : i];
          const [u, d] = [row ? i - 2 * COLUMNS : i, row < ROWS - 1 ? i + 2 * COLUMNS : i];
          let grip = 0;
          if (pointer) {
            const [x, y] = [column * cell.width - pointer.x, row * cell.height - pointer.y];
            grip = Math.exp(-(x * x + y * y) / (2 * reach * reach * 0.3));
          }
          for (let axis = 0; axis < 2; axis += 1) {
            const [now, own] = [home[i + axis], speed[i + axis]];
            const pull = (home[l + axis] + home[r + axis] - 2 * now) * sx * 9 + (home[u + axis] + home[d + axis] - 2 * now) * sy * 9;
            let next = own + (pull - GEL.pull * now - GEL.drag * own) * h;
            if (pointer) next += ((axis ? pointer.vy : pointer.vx) * GRIP - next) * grip * Math.min(1, h * 26);
            speed[i + axis] = clamp(next, -2600, 2600);
          }
        }
      }
      for (let i = 0; i < home.length; i += 1) {
        home[i] += speed[i] * h;
        most = Math.max(most, Math.abs(home[i]), Math.abs(speed[i]) * 0.02);
      }
    }
    return most;
  }

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(linked);
    gl.uniform1i(uniforms.letters, 0);
    gl.uniform1i(uniforms.field, 1);
    gl.uniform2f(uniforms.size, size.width, size.height);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, COLUMNS, ROWS, 0, gl.RG, gl.FLOAT, home);
    gl.bindVertexArray(quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Shows the wet letters in place of the page's own, which stay for screen readers and selection. */
  function show(moving) {
    canvas.style.visibility = moving ? 'visible' : 'hidden';
    h1.style.color = moving ? 'transparent' : '';
  }

  const wake = loop(signal, (dt) => {
    const still = flow(Math.min(dt, 0.025)) < 0.25;
    if (pointer) {
      // The hand's speed fades between the events, so a pointer that stops lets the ink go.
      pointer.vx *= Math.exp(-dt * 14);
      pointer.vy *= Math.exp(-dt * 14);
    }
    show(!still);
    if (!still) {
      draw();
      return true;
    }
    home.fill(0);
    speed.fill(0);
    return Boolean(pointer) && Math.hypot(pointer.vx, pointer.vy) > 2;
  });
  onEnd(signal, () => show(false));

  let last = null;
  addEventListener('pointermove', (event) => {
    if (document.documentElement.classList.contains('has-wall')) return;
    const box = h1.getBoundingClientRect();
    const x = bleed + (mark.turned ? box.bottom - event.clientY : event.clientX - box.left);
    const y = bleed + (mark.turned ? event.clientX - box.left : event.clientY - box.top);
    if (last && event.timeStamp - last.time < 120) {
      const seconds = Math.max(0.004, (event.timeStamp - last.time) / 1000);
      if (x > -60 && x < size.width + 60 && y > -60 && y < size.height + 60) {
        const { vx, vy } = pointer ?? { vx: 0, vy: 0 };
        const [dx, dy] = [(x - last.x) / seconds, (y - last.y) / seconds];
        const most = FASTEST * mark.height;
        const held = Math.tanh(Math.hypot(dx, dy) / most) * most / Math.max(1, Math.hypot(dx, dy));
        pointer = { x, y, vx: 0.5 * vx + 0.5 * dx * held, vy: 0.5 * vy + 0.5 * dy * held };
        wake();
      } else pointer = null;
    }
    last = { x, y, time: event.timeStamp };
  }, { signal, passive: true });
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
