// The smoke the stamp's hit drives out from under its edges (stamp.js): puffs that shoot out along the slide, slow down,
// swell and wear away. Some of them come up in front of the stamp.

import { program, vertices } from '../motion/gl.js';
import { mix } from '../motion/live.js';
import { PUFFS, SMOKE } from './stamp-shaders.js';

const COUNT = 120;
const DRAG = 4.2; // how fast they slow down, per second
const FLOATS = 8;
const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

const between = (a, b) => mix(a, b, Math.random());

export function makeSmoke(gl) {
  const sheet = paint(gl);
  const { linked, uniforms } = program(gl, SMOKE.vertex, SMOKE.fragment);
  const quad = vertices(gl, QUAD, [2]);
  const data = new Float32Array(COUNT * FLOATS);
  const buffer = gl.createBuffer();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [[1, 3, 0], [2, 2, 3], [3, 3, 5]].forEach(([location, size, offset]) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS * 4, offset * 4);
    gl.vertexAttribDivisor(location, 1);
  });
  gl.bindVertexArray(null);
  let puffs = [];

  /** Drives smoke out from under a base of `length` by `depth` px around (x, y). */
  function burst({ x, y, length, depth, unit }) {
    puffs = Array.from({ length: COUNT }, () => {
      // From somewhere on the edge, straight out, and fanning out along it.
      const side = Math.random();
      const [ex, ey] = side < 0.44 ? [0, 1] : side < 0.64 ? [0, -1] : side < 0.82 ? [-1, 0] : [1, 0];
      const spot = between(-1, 1);
      const speed = unit * (180 + 760 * Math.random() ** 1.6);
      const fan = unit * (spot * 260 + between(-110, 110));
      return {
        x: x + (ex ? ex : spot) * (length / 2 - 6 * unit),
        y: y + (ey ? ey : spot) * (depth / 2 - 6 * unit),
        z: between(4, 16) * unit,
        vx: ex * speed + (ey ? fan : 0),
        vy: ey * speed + (ex ? fan * 0.5 : 0),
        vz: between(10, 150) * unit,
        size: between(16, 34) * unit,
        swell: between(60, 150) * unit,
        turn: between(-0.5, 0.5),
        spin: between(-0.7, 0.7),
        which: Math.floor(Math.random() * 8),
        age: 0,
        life: between(0.55, 1.25),
        strength: between(0.4, 0.85),
        inFront: ey >= 0 && Math.random() < 0.4,
        rise: -between(10, 46) * unit,
      };
    });
  }

  /** Moves it on by `dt` seconds. Returns whether any is left. */
  function step(dt) {
    const slow = Math.exp(-DRAG * dt);
    for (const puff of puffs) {
      puff.age += dt;
      puff.x += puff.vx * dt;
      puff.y += (puff.vy + puff.rise) * dt;
      puff.z += puff.vz * dt;
      puff.vx *= slow;
      puff.vy *= slow;
      puff.vz *= slow;
      puff.turn += puff.spin * dt;
    }
    puffs = puffs.filter(({ age, life }) => age < life);
    return puffs.length > 0;
  }

  /** Draws the smoke behind the stamp, or that in front of it. */
  function draw(inFront, eye, view) {
    let count = 0;
    for (const puff of puffs) {
      if (puff.inFront !== inFront) continue;
      const old = puff.age / puff.life;
      const seen = Math.min(1, puff.age / 0.05) * (1 - old) ** 0.7 * puff.strength;
      data.set([puff.x, puff.y, puff.z, puff.size + puff.swell * (1 - Math.exp(-3.4 * puff.age)), puff.turn, puff.which, old, seen], count * FLOATS);
      count += 1;
    }
    if (!count) return;
    gl.useProgram(linked);
    gl.uniform3fv(uniforms.eye, eye);
    gl.uniform4fv(uniforms.view, view);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sheet);
    gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  return { burst, step, draw, clear: () => { puffs = []; } };
}

/** Paints the eight puffs onto a texture. */
function paint(gl) {
  const [width, height] = [1024, 512];
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.viewport(0, 0, width, height);
  gl.disable(gl.BLEND);
  gl.useProgram(program(gl, PUFFS.vertex, PUFFS.fragment).linked);
  gl.bindVertexArray(vertices(gl, QUAD, [2]));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}
