// The little WebGL 2 the site needs, without a library: the wet ink of the hero's name (wordmark/ink.js), the paper of the
// Realizacje previews (paper.js), the stamp on Kontakt (stamp.js).

import { onEnd } from './live.js';

/** A WebGL 2 context on a canvas, or null where there is none. It is let go when the signal, if any, ends. */
export function context(signal, canvas, options = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, ...options });
  if (!gl) return null;
  if (signal) onEnd(signal, () => gl.getExtension('WEBGL_lose_context')?.loseContext());
  return gl;
}

export function program(gl, vertex, fragment) {
  const linked = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(linked, shader);
  }
  gl.linkProgram(linked);
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(linked));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(linked, gl.ACTIVE_UNIFORMS); i += 1) {
    const { name } = gl.getActiveUniform(linked, i);
    uniforms[name.replace('[0]', '')] = gl.getUniformLocation(linked, name);
  }
  return { linked, uniforms };
}

/** Sizes a canvas to a box at the screen's density (at most `most`), and returns that density. */
export function fitCanvas(canvas, width, height, most = 2) {
  const density = Math.min(most, devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  return density;
}

/** A vertex array from interleaved floats: `layout` lists the size of each attribute, in location order. */
export function vertices(gl, data, layout, indices) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const stride = layout.reduce((a, b) => a + b, 0) * 4;
  let offset = 0;
  layout.forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
    offset += size * 4;
  });
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return array;
}
