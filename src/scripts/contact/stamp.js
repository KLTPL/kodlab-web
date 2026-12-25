// "Gotowe." is stamped on the slide. The stamp drops in from the top, upright; it swings its face to the slide, draws back
// and hits; smoke rolls out from under it; it lifts off the way it came, and the word is there. The scene is WebGL, in px
// of the slide with z towards the visitor. The model: stamp-model.js; how it is drawn: stamp-shaders.js, smoke.js.

import { context, fitCanvas, program, vertices } from '../motion/gl.js';
import { add, clamp, loop, mix, onEnd } from '../motion/live.js';
import { makeSmoke } from './smoke.js';
import { buildStamp } from './stamp-model.js';
import { SHADOW, STAMP } from './stamp-shaders.js';

/** When things happen, in seconds: it hangs in front of the slide; it is drawn back; it hits; it lifts; it is gone. */
const [HANGS, DRAWN, HIT, LIFTS, GONE] = [0.46, 0.84, 0.97, 1.1, 1.7];
/** The base's edge around the word, in the model's px. */
const EDGE = { x: 24, y: 24 };
/** How far the light throws a shadow, for each px a thing is off the slide. */
const THROW = [0.3, 0.62];
const RIGHT_ANGLE = Math.PI / 2;

/** From 0 to 1 while `t` goes from `a` to `b`, starting and ending gently. */
const eased = (a, b, t) => {
  const s = clamp((t - a) / (b - a), 0, 1);
  return s * s * s * (s * (s * 6 - 15) + 10);
};
const landing = (a, b, t) => 1 - (1 - clamp((t - a) / (b - a), 0, 1)) ** 3;

/** Where the stamp is `t` seconds in: its foot (x, y, z), how far its face has swung to the slide, and its other turns. */
function pose(t, { x, y, unit, inward }) {
  const hang = y + 215 * unit;
  if (t < LIFTS) {
    const swung = eased(0.36, DRAWN - 0.02, t);
    const struck = clamp((t - DRAWN) / (HIT - DRAWN), 0, 1) ** 2.2;
    return {
      x: x + inward * 80 * unit * (1 - swung),
      y: mix(mix(-230 * unit, hang, landing(0, HANGS, t)), y, swung),
      z: unit * mix(mix(150, 285, eased(0.4, DRAWN, t)), 0, struck),
      swing: mix(0.06, RIGHT_ANGLE, swung),
      yaw: inward * mix(0.52, 0, eased(0.05, DRAWN - 0.06, t)),
      roll: inward * mix(-0.12, 0, eased(0, DRAWN - 0.1, t)),
    };
  }
  const s = clamp((t - LIFTS) / (GONE - LIFTS), 0, 1);
  return {
    x: x + inward * 40 * unit * s * s,
    y: mix(y, y - 760 * unit, s ** 2.4),
    z: unit * 300 * (1 - (1 - s) ** 2.2),
    swing: mix(RIGHT_ANGLE, 0.5, eased(0.12, 1, s)),
    yaw: inward * 0.35 * s * s,
    roll: inward * -0.1 * s * s,
  };
}

/** The turn as a matrix, by columns: around its handle, then its face to the slide, then in the plane of the screen. */
function turned({ swing, yaw, roll }) {
  const [cs, ss, cy, sy, cr, sr] = [Math.cos(swing), Math.sin(swing), Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)];
  const column = ([px, py, pz]) => {
    const [x, y, z] = [px * cy + pz * sy, py, pz * cy - px * sy]; // around the handle
    const [dy, dz] = [z * ss - y * cs, y * ss + z * cs]; // up the handle is up the screen, or towards the visitor
    return [x * cr - dy * sr, x * sr + dy * cr, dz];
  };
  return new Float32Array([column([1, 0, 0]), column([0, 1, 0]), column([0, 0, 1])].flat());
}

/** Makes the scene over `section` for the word in `heading`. Null where there is no WebGL 2. */
export function makeStamp(signal, section, heading) {
  const canvas = add(signal, section, 'canvas', 'stamp');
  const gl = context(signal, canvas);
  if (!gl) {
    canvas.remove();
    return null;
  }
  const solid = program(gl, STAMP.vertex, STAMP.fragment);
  const shade = program(gl, SHADOW.vertex, SHADOW.fragment);
  const smoke = makeSmoke(gl);
  const quad = vertices(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2]);
  let scene = null;

  /** Measures the word and makes the stamp to fit it. */
  function fit() {
    const box = section.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(heading.firstElementChild); // the span itself may be as wide as the slide
    const word = text.getBoundingClientRect();
    const unit = clamp(word.width / 420, 0.62, 1.4);
    const [x, y] = [word.left - box.left + word.width / 2, word.top - box.top + word.height / 2];
    // The part of the slide it all happens on.
    const left = Math.max(0, Math.floor(x - word.width / 2 - 340 * unit));
    const view = [left, 0, Math.ceil(Math.min(box.width, x + word.width / 2 + 340 * unit)) - left, Math.ceil(Math.min(box.height, y + 640 * unit))];
    // The word stands at a side of the slide: what comes nearer to the visitor moves in from it, not off the screen.
    const inward = x > box.width / 2 ? -1 : 1;
    const [length, depth] = [word.width / unit + 2 * EDGE.x, parseFloat(getComputedStyle(heading).fontSize) * 0.7 / unit + 2 * EDGE.y];
    const { points, index } = buildStamp(length, depth);
    fitCanvas(canvas, view[2], view[3]);
    Object.assign(canvas.style, { left: `${view[0]}px`, top: `${view[1]}px` });
    scene = {
      x, y, unit, inward, length: length * unit, depth: depth * unit, view,
      // From above the word, so that the handle shows under the base and not over the screen's edge.
      eye: [x - inward * 170 * unit, y - 400 * unit, 1350 * unit],
      stamp: vertices(gl, points, [3, 3, 1], index),
      count: index.length,
    };
  }

  function draw(t) {
    const { eye, view, unit, stamp, count } = scene;
    const at = pose(t, scene);
    const turn = turned(at);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    if (t < GONE) drawShadow(at, turn);
    smoke.draw(false, eye, view);
    if (t < GONE) {
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(solid.linked);
      gl.uniform3fv(solid.uniforms.eye, eye);
      gl.uniform4fv(solid.uniforms.view, view);
      gl.uniformMatrix3fv(solid.uniforms.turn, false, turn);
      gl.uniform3f(solid.uniforms.stands, at.x, at.y, at.z);
      gl.uniform1f(solid.uniforms.unit, unit);
      gl.bindVertexArray(stamp);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.DEPTH_TEST);
    }
    smoke.draw(true, eye, view);
  }

  /** The base throws the shadow of a box, the handle that of a rod with a knob. */
  function drawShadow({ x, y, z }, m) {
    const { unit, view, length, depth } = scene;
    const cast = ([px, py, pz]) => [px + THROW[0] * pz, py + THROW[1] * pz];
    const way = (axis, size) => [0, 1, 2].map((k) => m[axis * 3 + k] * size);
    const point = (up) => way(1, up * unit).map((value, k) => value + [x, y, z][k]);
    const sides = [way(0, length / 2), way(1, 23 * unit), way(2, depth / 2)].map(cast);
    const size = Math.hypot(...sides[0]);
    const along = sides[0].map((value) => value / size);
    const reach = (a, b) => sides.reduce((sum, side) => sum + Math.abs(side[0] * a + side[1] * b), 0);
    const [middle, neck, knob] = [point(23), point(50), point(166)];
    gl.useProgram(shade.linked);
    gl.uniform4fv(shade.uniforms.view, view);
    gl.uniform4f(shade.uniforms.base, ...cast(middle), reach(...along) * 0.96, reach(-along[1], along[0]) * 0.92);
    gl.uniform2f(shade.uniforms.baseTurn, ...along);
    gl.uniform4f(shade.uniforms.rod, ...cast(neck), ...cast(knob));
    gl.uniform2f(shade.uniforms.thick, 15 * unit, 32 * unit);
    const soft = (point_) => 3 * unit + 0.26 * Math.max(0, point_[2]);
    gl.uniform3f(shade.uniforms.blur, soft(middle), soft(neck), soft(knob));
    gl.uniform1f(shade.uniforms.dark, 0.46 / (1 + z / (260 * unit)));
    gl.bindVertexArray(quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Plays it, `pause` ms from now. `onHit(at)` is called on the frame it hits, `at` 0 to 1 across the slide. Resolves
      once the smoke has cleared. */
  function play(run, pause, onHit) {
    fit();
    let time = -pause / 1000;
    let hasHit = false;
    return new Promise((resolve, reject) => {
      onEnd(run, () => {
        smoke.clear();
        draw(GONE);
        reject(run.reason);
      });
      loop(AbortSignal.any([signal, run]), (dt) => {
        time += dt;
        if (time < 0) return true;
        let smoking = hasHit && smoke.step(dt);
        if (!hasHit && time >= HIT) {
          hasHit = smoking = true;
          smoke.burst(scene);
          onHit(scene.x / section.offsetWidth);
        }
        draw(time);
        if (time < GONE || smoking) return true;
        resolve();
        return false;
      })();
    });
  }

  // Drawn once and wiped at once, or the first frame would wait for the graphics card to get ready.
  fit();
  draw(HIT);
  draw(GONE);
  return { play };
}
