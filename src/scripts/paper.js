// The Realizacje preview (peek.js) as a sheet of stiff paper held at its foot. While the pointer moves, its top trails a
// little, the side that trails curls back and the light changes with it; then it settles flat. Nothing flutters and
// nothing swings twice. Drawn with WebGL in the card's own place, from the card's own words and pictures: what is shown,
// where and when stays with peek.js, and so does the plain card where there is no WebGL 2.

import { context, fitCanvas, program, vertices } from './motion/gl.js';
import { clamp, loop, mix } from './motion/live.js';
import { Spring } from './motion/spring.js';

const [COLUMNS, ROWS] = [20, 14];
const GAP = 20; // px between the hand and the sheet's foot, as in peek.js
const SPILL = 56; // px around the sheet, for its shadow
/** Where the hand is in the picture: this far from the sides of the sheet, and from the picture's foot. */
const [SIDE, FOOT] = [110, 70];
const SWAP = 0.32; // seconds for the next site to come in over the last
const GREY = [236, 236, 236, 255];

const VERTEX = `
  layout(location = 0) in vec2 grid;
  uniform vec2 card, view, hand; uniform float grown, lean, foot, top, curl;
  out vec2 at; out vec3 facing;
  // A point of the sheet, given in px from the middle of its foot, bent: along arcs, so that no side gets longer.
  vec3 bent(vec2 p) {
    float more = abs(top - foot) < 1e-4 ? 1e-4 / card.y : (top - foot) / card.y;
    float angle = foot + more * p.y;
    vec3 q = vec3(p.x, (sin(angle) - sin(foot)) / more, (cos(foot) - cos(angle)) / more);
    float t = max(0.0, 0.5 - sign(curl) * p.x / card.x);
    float c = abs(curl) * (0.45 + 0.55 * clamp(p.y / card.y, 0.0, 1.0));
    return q + vec3(sign(curl) * card.x * c * c * t * t * t * 0.667, 0.0, -card.x * c * t * t);
  }
  void main() {
    vec2 p = mix(vec2(-0.5 * card.x - ${SPILL}.0, -${SPILL}.0), vec2(0.5 * card.x + ${SPILL}.0, card.y + ${SPILL}.0), grid);
    at = vec2(p.x + 0.5 * card.x, card.y - p.y);
    vec3 q = bent(p);
    facing = cross(bent(p + vec2(4.0, 0.0)) - q, bent(p + vec2(0.0, 4.0)) - q);
    q.y += ${GAP}.0;
    q *= grown;
    vec2 flat_ = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * q.xy;
    vec2 middle = vec2(0.0, ${GAP}.0 + 0.5 * card.y);
    float focus = 2.8 * card.x;
    flat_ = middle + (flat_ - middle) * focus / (focus - q.z);
    vec2 place = (hand + flat_ * vec2(1.0, -1.0)) / view;
    gl_Position = vec4(place.x * 2.0 - 1.0, 1.0 - place.y * 2.0, 0.0, 1.0);
  }`;
const FRAGMENT = `
  in vec2 at; in vec3 facing; out vec4 colour;
  uniform sampler2D shot, words; uniform vec2 card; uniform vec4 glass; uniform float ratio, roll, there; uniform bool shade;
  float box(vec2 p, vec2 size, float r) {
    vec2 q = abs(p - 0.5 * size) - 0.5 * size + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    if (shade) {
      float far = box(at - vec2(16.0, 40.0), card - 32.0, 14.0);
      colour = vec4(vec3(0.0), 0.6 * smoothstep(40.0, -40.0, far) * there);
      return;
    }
    float edge = box(at, card, 14.0);
    float px = max(1e-3, fwidth(edge));
    vec2 p = at - glass.xy;
    float pane = box(p, glass.zw, 8.0);
    vec3 site = texture(shot, vec2(p.x, p.y + roll) / vec2(glass.z, glass.z * ratio), -0.6).rgb;
    site *= 1.0 - 0.12 * smoothstep(-1.5, -0.5, pane);
    float foot = glass.y + glass.w;
    float ink = at.y < foot ? 0.0 : texture(words, vec2(at.x, at.y - foot) / vec2(card.x, card.y - foot)).a;
    vec3 paint = mix(vec3(1.0 - ink), site, clamp(0.5 - pane / px, 0.0, 1.0));
    // From the upper left; what turns away gets darker. A flat sheet is shown as it is.
    vec3 lamp = normalize(vec3(-0.1, 0.5, 0.95));
    vec3 n = normalize(facing);
    paint *= clamp(1.0 + 0.8 * (dot(n, lamp) - lamp.z) - 3.2 * (1.0 - n.z), 0.66, 1.0);
    float cover = clamp(0.5 - edge / px, 0.0, 1.0) * there;
    colour = vec4(min(paint, 1.0) * cover, cover);
  }`;

/** Makes the sheet. `hand` is where peek.js keeps the pointer's place and speed. Null where there is no WebGL 2. */
export default function makePaper({ peek, card, layers, hand }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'peek-paper';
  const gl = context(null, canvas, { antialias: false });
  if (!gl) return null;
  peek.append(canvas);
  const { linked, uniforms } = program(gl, VERTEX, FRAGMENT);
  const mesh = grid(gl);

  const size = { w: 0, h: 0 };
  const view = { w: 0, h: 0 };
  let glass = [];
  const sites = layers.map((layer) => ({ layer, ratio: 1, shot: texture(gl, true), words: texture(gl, false), written: false }));
  for (const site of sites) load(gl, site);

  function fit() {
    if (!card.offsetWidth || (card.offsetWidth === size.w && card.offsetHeight === size.h)) return;
    Object.assign(size, { w: card.offsetWidth, h: card.offsetHeight });
    Object.assign(view, { w: size.w + 2 * SIDE, h: size.h + GAP + 2 * FOOT });
    fitCanvas(canvas, view.w, view.h);
    canvas.style.left = `${-Math.floor(view.w / 2)}px`; // on whole px, or the sheet would blur
    canvas.style.top = `${FOOT - view.h}px`;
    const screen = layers[0].querySelector('.peek-screen');
    glass = [...placeIn(card, screen), screen.offsetWidth, screen.offsetHeight];
    for (const site of sites) site.written = false;
  }

  /** What is on the sheet: the newest site on top, still coming in over the ones under it. */
  let stack = [];
  let isOpen = false;
  const grown = new Spring({ response: 0.46, damping: 0.86, value: 0.5 });
  const there = new Spring({ response: 0.24, damping: 1 });
  const lean = new Spring({ response: 0.42, damping: 0.85 });
  const back = new Spring({ response: 0.55, damping: 0.8 });
  const curl = new Spring({ response: 0.55, damping: 0.85 });
  const springs = [grown, there, lean, back, curl];

  const wake = loop(null, (dt, now) => {
    const { x: { v: vx }, y: { v: vy } } = hand;
    grown.target = isOpen ? 1 : 0.5;
    there.target = isOpen ? 1 : 0;
    // At an ordinary pace it already bends; a fast one cannot bend it much more.
    const [across, along] = [Math.tanh(vx / 1000), Math.tanh(vy / 800)];
    lean.target = -0.09 * across;
    back.target = 0.2 * along - 0.17 * Math.abs(across);
    curl.target = 0.2 * across;
    for (const spring of springs) spring.step(dt);
    for (const entry of stack) entry.in = Math.min(1, entry.in + dt / SWAP);
    stack = stack.slice(Math.max(0, stack.findLastIndex((entry) => entry.in === 1)));
    const seen = isOpen || there.value > 0.01;
    canvas.style.visibility = seen ? 'visible' : 'hidden';
    if (seen) draw(now);
    return seen;
  });

  function draw(now) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(linked);
    gl.bindVertexArray(mesh.array);
    gl.uniform2f(uniforms.card, size.w, size.h);
    gl.uniform2f(uniforms.view, view.w, view.h);
    gl.uniform2f(uniforms.hand, view.w / 2, view.h - FOOT);
    gl.uniform4fv(uniforms.glass, glass);
    gl.uniform1i(uniforms.words, 1);
    for (const [name, value] of Object.entries({ grown: grown.value, lean: lean.value, foot: 0.25 * back.value, top: 1.6 * back.value, curl: curl.value })) gl.uniform1f(uniforms[name], value);
    const pass = (shade, seen) => {
      gl.uniform1i(uniforms.shade, shade);
      gl.uniform1f(uniforms.there, clamp(there.value, 0, 1) * seen);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };
    pass(true, 1);
    for (const { site, since, in: entered } of stack) {
      if (!site.written) write(gl, site, card, glass);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, site.shot);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, site.words);
      gl.uniform1f(uniforms.ratio, site.ratio);
      gl.uniform1f(uniforms.roll, browsed(site, now - since));
      pass(false, entered * entered * (3 - 2 * entered));
    }
  }

  /** How far a screenshot has scrolled by, in px: to its foot and back, as on the plain card (site-work.css). */
  function browsed({ layer, ratio }, elapsed) {
    const time = parseFloat(layer.style.getPropertyValue('--browse')) * 1000;
    const travel = Math.max(0, glass[2] * ratio - glass[3]);
    return time ? mix(0, travel, 0.5 - Math.cos((Math.PI * Math.max(0, elapsed - 900)) / time) / 2) : 0;
  }

  return {
    show(index) {
      const site = sites[index];
      if (!isOpen) stack = [];
      if (stack.at(-1)?.site !== site) stack.push({ site, since: performance.now(), in: stack.length ? 0 : 1 });
    },
    open() {
      fit();
      if (there.value < 0.05) {
        grown.jump(0.5);
        for (const spring of [lean, curl]) spring.jump(0);
        back.jump(-0.45); // it stands up as it grows
      }
      isOpen = true;
      wake();
    },
    close() {
      isOpen = false;
      wake();
    },
  };
}

/** Where a part of the card is on it, in px, whatever the card is doing on screen. */
function placeIn(card, node) {
  let [x, y] = [0, 0];
  for (let at = node; at !== card; at = at.offsetParent) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return [x, y];
}

/** The sheet's points, 0 to 1 across and up, and its triangles. */
function grid(gl) {
  const points = [];
  const index = [];
  for (let r = 0; r <= ROWS; r += 1) for (let c = 0; c <= COLUMNS; c += 1) {
    points.push(c / COLUMNS, r / ROWS);
    if (r === ROWS || c === COLUMNS) continue;
    const i = r * (COLUMNS + 1) + c;
    index.push(i, i + 1, i + COLUMNS + 1, i + 1, i + COLUMNS + 2, i + COLUMNS + 1);
  }
  return { array: vertices(gl, new Float32Array(points), [2], new Uint16Array(index)), count: index.length };
}

/** A texture, grey until something is put on it. */
function texture(gl, mipmaps) {
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(GREY));
  const set = (name, value) => gl.texParameteri(gl.TEXTURE_2D, name, value);
  set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  set(gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  return made;
}

/** Puts a site's screenshot on its texture before it is needed: decoded off the main thread, so that no frame waits. */
async function load(gl, site) {
  const image = site.layer.querySelector('img');
  if (!image) return;
  await image.decode();
  const bitmap = await createImageBitmap(image);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, site.shot);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.generateMipmap(gl.TEXTURE_2D);
  site.ratio = bitmap.height / bitmap.width;
  bitmap.close();
}

/** Writes the site's address and status; for one without a screenshot, also the words in its place. */
function write(gl, site, card, [, top, width, height]) {
  const density = 2 * Math.min(2, devicePixelRatio || 1);
  const sheet = (w, h) => {
    const drawing = document.createElement('canvas');
    Object.assign(drawing, { width: Math.round(w * density), height: Math.round(h * density) });
    const pen = drawing.getContext('2d');
    pen.scale(density, density);
    pen.textBaseline = 'middle';
    return { drawing, pen };
  };
  const type = (node, pen) => {
    const { fontWeight, fontSize, fontFamily, color } = getComputedStyle(node);
    pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    pen.fillStyle = color;
  };
  const put = (unit, target, drawing) => {
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawing);
  };
  const strip = sheet(card.offsetWidth, card.offsetHeight - top - height);
  for (const word of site.layer.querySelectorAll('.peek-caption span')) {
    type(word, strip.pen);
    const [x, y] = placeIn(card, word);
    strip.pen.fillText(word.textContent, x, y + word.offsetHeight / 2 - top - height);
  }
  put(gl.TEXTURE1, site.words, strip.drawing);
  const missing = site.layer.querySelector('.peek-missing');
  if (missing) {
    const pane = sheet(width, height);
    pane.pen.fillStyle = `rgb(${GREY.slice(0, 3)})`;
    pane.pen.fillRect(0, 0, width, height);
    type(missing, pane.pen);
    pane.pen.textAlign = 'center';
    pane.pen.fillText(missing.textContent, width / 2, height / 2);
    put(gl.TEXTURE0, site.shot, pane.drawing);
    gl.generateMipmap(gl.TEXTURE_2D);
    site.ratio = height / width;
  }
  site.written = true;
}
