// The plane as it is drawn: WebGL over the whole slide, in px of the slide with z towards the visitor. The dashed line lies
// on the slide, the plane's shadow falls on both, the plane is in front.

import { context, fitCanvas, program, vertices } from '../motion/gl.js';
import { add } from '../motion/live.js';
import { makeLine } from './line.js';
import { PLANE, planeMesh, printSheet } from './model.js';

/** Of the soft shadow, and how dark each is. */
const LAYERS = 16;
const DARK = 0.0135;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => v.map((c) => c / Math.hypot(...v));

/** The turn, by columns, of a plane that climbs by `climb`, heads `yaw` round from the right, and rolls. */
function flying({ climb, yaw, roll }) {
  const [ct, st, cp, sp] = [Math.cos(climb), Math.sin(climb), Math.cos(yaw), Math.sin(yaw)];
  const ahead = [ct * cp, -st, ct * sp];
  const up = [-st * cp, -ct, -st * sp];
  const aside = cross(ahead, up);
  const over = up.map((v, i) => v * Math.cos(roll) + aside[i] * Math.sin(roll));
  return [cross(ahead, over), ahead.map((v) => -v), over.map((v) => -v)];
}

/** The same while the sheet, held up to the visitor (`air` 0), turns into the pose of a plane in the air (1). */
function turned(pose) {
  const [ax, ay, az] = flying(pose);
  const t = pose.air;
  if (t > 0.999) return [ax, ay, az];
  // The axes blended, then squared up again: near enough to a turn for a third of a second.
  const down = unit([ay[0] * t, 1 - t + ay[1] * t, ay[2] * t]);
  const right = [1 - t + ax[0] * t, ax[1] * t, ax[2] * t];
  const along = right.reduce((sum, c, i) => sum + c * down[i], 0);
  const across = unit(right.map((c, i) => c - down[i] * along));
  return [across, down, cross(across, down)];
}

/** A colour of the page as WebGL takes it. */
function rgb(colour) {
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((part) => part / 255);
}

/** Makes the scene over `section`. Null where there is no WebGL 2. */
export function makeScene(signal, section, words) {
  const canvas = add(signal, section, 'canvas', 'plane-stage');
  const gl = context(signal, canvas);
  if (!gl) {
    canvas.remove();
    return null;
  }
  const { fontFamily } = getComputedStyle(section.querySelector('h2'));
  const red = getComputedStyle(section).getPropertyValue('--red');
  const { linked, uniforms } = program(gl, PLANE.vertex, PLANE.fragment);
  const mesh = planeMesh();
  const shape = vertices(gl, mesh, [2, 3]);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, printSheet(words, fontFamily, red));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const line = makeLine(gl, rgb(red));
  let view = [1, 1];
  let density = 1;

  return {
    lay: line.lay,
    fit(wide, tall) {
      view = [wide, tall];
      density = fitCanvas(canvas, wide, tall);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(linked);
      gl.uniform3f(uniforms.eye, wide / 2, tall / 2, 1.3 * Math.max(wide, tall));
      gl.uniform2f(uniforms.view, wide, tall);
    },
    /** Draws the plane as `pose` says, or nothing without one, and the part of the line from and to so far along it. */
    draw(pose, [from, to]) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      line.draw(from, to, view, density);
      if (!pose) return;
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(linked);
      gl.bindVertexArray(shape);
      gl.uniform4f(uniforms.folds, ...pose.folds);
      gl.uniformMatrix3fv(uniforms.turn, false, turned(pose).flat());
      gl.uniform3f(uniforms.stands, pose.x, pose.y, pose.off);
      gl.uniform1f(uniforms.size, pose.size);
      gl.uniform1f(uniforms.dark, DARK);
      for (let layer = 0; layer < LAYERS; layer += 1) {
        const spread = (layer / (LAYERS - 1) - 0.5) * 0.2;
        gl.uniform3f(uniforms.shade, 0.16 + spread, 0.4 + spread, 0.01 + layer * 0.002);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 5);
      }
      gl.uniform3f(uniforms.shade, 0, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 5);
    },
  };
}
