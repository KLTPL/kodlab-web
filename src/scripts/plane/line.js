// The dashed line ahead of the plane: the flight it is about to make. The plane takes the dashes up as it flies.

import { program } from '../motion/gl.js';

/** A dash and the gap after it, in thicknesses of the line. */
const [DASH, GAP] = [4, 3.4];
const MOST = 700;

const LINE = {
  vertex: `
    layout(location = 0) in vec4 dash; // where it is, and its way times half its length
    layout(location = 1) in float far; // how far along the flight
    uniform vec2 view; uniform float thick; uniform vec2 shown; // the part of the flight that is drawn, from and to
    out vec2 spot; out vec2 body;
    void main() {
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
      float half_length = length(dash.zw);
      vec2 along = dash.zw / half_length;
      // It shrinks away as the plane's nose reaches it, and the line tapers to its end.
      float grown = smoothstep(shown.x, shown.x + 2.0 * half_length, far) * (1.0 - smoothstep(shown.y - 14.0 * thick, shown.y, far));
      body = vec2(half_length, 0.5 * thick) * grown;
      spot = corner * (body + 1.0);
      vec2 at = (dash.xy + along * spot.x + vec2(-along.y, along.x) * spot.y) / view * 2.0 - 1.0;
      gl_Position = grown > 0.0 ? vec4(at.x, -at.y, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
    }`,
  fragment: `
    in vec2 spot; in vec2 body; out vec4 colour;
    uniform vec3 ink; uniform float density;
    void main() {
      vec2 past = vec2(max(0.0, abs(spot.x) - body.x + body.y), spot.y);
      colour = vec4(ink, 1.0) * clamp((body.y - length(past)) * density + 0.5, 0.0, 1.0);
    }`,
};

export function makeLine(gl, ink) {
  const { linked, uniforms } = program(gl, LINE.vertex, LINE.fragment);
  const data = new Float32Array(MOST * 5);
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [[4, 0], [1, 16]].forEach(([size, offset], location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 20, offset);
    gl.vertexAttribDivisor(location, 1);
  });
  gl.bindVertexArray(null);
  let count = 0;
  let thick = 0;

  return {
    /** Lays the dashes along a flight's points, `width` px thick. */
    lay(points, width) {
      thick = width;
      count = 0;
      const [half, pitch] = [(DASH * thick) / 2, (DASH + GAP) * thick];
      let index = 0;
      for (let far = half; far < points.at(-1).far && count < MOST; far += pitch) {
        while (points[index + 1].far < far) index += 1;
        const [a, b] = [points[index], points[index + 1]];
        const t = (far - a.far) / (b.far - a.far);
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const scale = half / Math.hypot(dx, dy);
        data.set([a.x + dx * t, a.y + dy * t, dx * scale, dy * scale, far], count * 5);
        count += 1;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 5);
    },
    /** Draws the part of the line between two distances along the flight. */
    draw(from, to, [wide, tall], density) {
      if (to <= from || !count) return;
      gl.useProgram(linked);
      gl.bindVertexArray(array);
      gl.uniform2f(uniforms.view, wide, tall);
      gl.uniform2f(uniforms.shown, from, to);
      gl.uniform1f(uniforms.thick, thick);
      gl.uniform1f(uniforms.density, density);
      gl.uniform3f(uniforms.ink, ...ink);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
  };
}
