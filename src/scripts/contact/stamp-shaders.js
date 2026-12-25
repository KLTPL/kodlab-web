// How the stamp, its shadow and the smoke are drawn (stamp.js). Everything is in px of the slide: x to the right, y down,
// z towards the visitor, the slide itself at 0. The eye looks straight at the slide from `eye`.

/** Takes a point to its place on the canvas, which shows the part of the slide `view` (left, top, width, height). */
const PLACE = `
  uniform vec3 eye; uniform vec4 view;
  vec4 place(vec3 p) {
    float w = 1.0 - p.z / eye.z;
    vec2 seen = eye.xy * w + p.xy - eye.xy;
    vec2 at = (seen - view.xy * w) / view.zw * 2.0 - w;
    return vec4(at.x, -at.y, -0.9 * p.z / eye.z * w, w);
  }`;

export const STAMP = {
  vertex: `
    layout(location = 0) in vec3 point; layout(location = 1) in vec3 normal; layout(location = 2) in float material;
    uniform mat3 turn; uniform vec3 stands; uniform float unit;
    out vec3 at; out vec3 facing; out vec3 own; flat out float soft;
    ${PLACE}
    void main() {
      at = stands + turn * (point * unit);
      facing = turn * normal;
      own = point;
      soft = material;
      gl_Position = place(at);
    }`,
  // Black lacquer in a dark room: a long window above it, a narrow one at its left, a lamp near its left end, and the red
  // slide behind.
  fragment: `
    in vec3 at; in vec3 facing; in vec3 own; flat in float soft; out vec4 colour;
    uniform highp vec3 eye; uniform highp vec3 stands; uniform highp float unit;
    float window(vec2 p, vec2 size, float blur) {
      vec2 d = smoothstep(size + blur, size - blur, abs(p));
      return d.x * d.y;
    }
    vec3 room(vec3 d, float blur) {
      vec3 light = vec3(0.02 + 0.05 * smoothstep(1.0, -1.0, d.y));
      light += 0.9 * smoothstep(-0.1, 0.9, d.y) * smoothstep(0.1, 0.9, d.z) * smoothstep(1.0, -0.8, d.x);
      if (d.y < -0.02) light += 11.0 * window(vec2(d.x + 0.15, d.z - 0.75) / -d.y - vec2(-0.2, 0.0), vec2(1.1, 0.42), blur);
      if (d.x < -0.02) light += 6.0 * window(vec2(d.y + 0.1, d.z - 0.5) / -d.x, vec2(0.7, 0.2), blur);
      return mix(light, vec3(0.8, 0.0, 0.0), smoothstep(0.12, -0.3, d.z));
    }
    void main() {
      vec3 n = normalize(facing);
      vec3 v = normalize(eye - at);
      float edge = pow(1.0 - max(0.0, dot(n, v)), 5.0);
      vec3 lamp = (stands - at) / unit + vec3(-330.0, -230.0, 380.0);
      float lit = max(0.0, dot(n, normalize(lamp))) * 190000.0 / dot(lamp, lamp);
      float shine = pow(max(0.0, dot(n, normalize(normalize(lamp) + v))), 26.0) * 190000.0 / dot(lamp, lamp);
      vec3 paint;
      if (soft > 0.5) paint = vec3(0.05, 0.008, 0.008) + 0.05 * lit;
      else {
        // The base is darker where the handle stands on it.
        float open = own.y > 45.0 && own.y < 46.5 ? mix(0.35, 1.0, smoothstep(26.0, 62.0, length(own.xz))) : 1.0;
        paint = (vec3(0.003) + 0.02 * lit + 0.09 * shine + room(reflect(-v, n), 0.2) * mix(0.045, 0.9, edge)) * open;
        // The slide throws its red back at what faces it.
        paint += vec3(0.10, 0.0, 0.0) * max(0.0, -n.z);
      }
      colour = vec4(pow(paint / (1.0 + 0.2 * paint), vec3(0.4545)), 1.0);
    }`,
};

/** The shadow on the slide: that of a box and of a rod, softer the further they are from it. */
export const SHADOW = {
  vertex: `
    layout(location = 0) in vec2 corner; uniform vec4 view; out vec2 at;
    void main() {
      at = view.xy + view.zw * (vec2(corner.x, -corner.y) * 0.5 + 0.5);
      gl_Position = vec4(corner, 0.0, 1.0);
    }`,
  fragment: `
    in vec2 at; out vec4 colour;
    uniform vec4 base; uniform vec2 baseTurn; uniform vec4 rod; uniform vec2 thick; uniform vec3 blur; uniform float dark;
    float box(vec2 p, vec2 half_) { vec2 q = abs(p) - half_ + 8.0; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 8.0; }
    float line(vec2 p, vec2 a, vec2 b) { vec2 way = b - a; return length(p - a - way * clamp(dot(p - a, way) / max(1.0, dot(way, way)), 0.0, 1.0)); }
    void main() {
      vec2 p = at - base.xy;
      p = vec2(dot(p, baseTurn), dot(p, vec2(-baseTurn.y, baseTurn.x)));
      float under = smoothstep(blur.x, -blur.x, box(p, base.zw));
      under = max(under, 0.9 * smoothstep(blur.y, -blur.y, line(at, rod.xy, mix(rod.xy, rod.zw, 0.75)) - thick.x));
      under = max(under, 0.9 * smoothstep(blur.z, -blur.z, line(at, rod.zw, rod.zw) - thick.y));
      colour = vec4(vec3(0.0), under * dark);
    }`,
};

const NOISE = `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float cloud(vec2 p) {
    float sum = 0.0, part = 0.5;
    for (int i = 0; i < 5; i += 1) { sum += part * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; part *= 0.5; }
    return sum;
  }`;

/** Eight puffs, painted once onto a sheet of 4 by 2: how thick they are, and how light falls on them. */
export const PUFFS = {
  vertex: 'layout(location = 0) in vec2 corner; out vec2 at; void main() { at = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }',
  fragment: `
    in vec2 at; out vec4 colour;
    ${NOISE}
    float thick(vec2 p, float seed) {
      vec2 bend = vec2(cloud(p * 1.3 + seed), cloud(p * 1.3 + seed + 31.7)) - 0.48;
      return smoothstep(1.0, 0.0, length(p + bend * 0.8) * 1.08) * (0.3 + 1.2 * cloud(p * 1.9 + bend * 1.5 + seed * 1.7));
    }
    void main() {
      vec2 cell = at * vec2(4.0, 2.0);
      float seed = 11.0 * (floor(cell.x) + 4.0 * floor(cell.y)) + 3.0;
      vec2 p = fract(cell) * 2.0 - 1.0;
      float here = thick(p, seed);
      vec2 slope = vec2(thick(p + vec2(0.05, 0.0), seed) - here, thick(p + vec2(0.0, 0.05), seed) - here) / 0.05;
      float light = 0.62 + 0.45 * dot(normalize(vec3(-slope, 0.9)), normalize(vec3(-0.5, 0.75, 0.6)));
      float rim = smoothstep(1.0, 0.8, max(abs(p.x), abs(p.y)));
      colour = vec4(clamp(light, 0.0, 1.0), 0.0, 0.0, clamp(here, 0.0, 1.0) * rim);
    }`,
};

export const SMOKE = {
  // Each puff: where, how big, how turned, which of the eight, how old (0 to 1), how strong.
  vertex: `
    layout(location = 0) in vec2 corner; layout(location = 1) in vec3 where; layout(location = 2) in vec2 shape; layout(location = 3) in vec3 state;
    out vec2 at; out vec2 life;
    ${PLACE}
    void main() {
      float c = cos(shape.y), s = sin(shape.y);
      vec2 spread = mat2(c, s, -s, c) * corner * shape.x;
      float which = state.x;
      at = (vec2(mod(which, 4.0), floor(which / 4.0)) + vec2(corner.x, -corner.y) * 0.5 + 0.5) / vec2(4.0, 2.0);
      life = state.yz;
      gl_Position = place(where + vec3(spread, 0.0));
    }`,
  // It wears away from its thin parts instead of only fading.
  fragment: `
    in vec2 at; in vec2 life; out vec4 colour; uniform sampler2D puffs;
    void main() {
      vec4 puff = texture(puffs, at);
      float worn = mix(0.0, 0.34, life.x);
      float thick = smoothstep(worn, worn + 0.7, puff.a) * life.y;
      vec3 light = mix(vec3(1.0, 0.55, 0.52), vec3(1.0), puff.r);
      colour = vec4(light * thick, thick);
    }`,
};
