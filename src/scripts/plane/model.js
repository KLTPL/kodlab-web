// A sheet of paper that folds into a plane, the classic dart, crease by crease. On the sheet x runs from its middle, y from
// its top edge, which becomes the nose, both in sheet widths; z towards its front. Folded, the plane flies along -y, its
// keel is at z 0 and its wings lie towards -z.

const HEIGHT = 1.414;
const [T1, T3] = [Math.tan(Math.PI / 8), Math.tan((3 * Math.PI) / 8)];
/** The crease the wings fold along: so far from the middle at the nose, and how much further for each unit of length. */
const WING = [0.035, 0.09];

/** The part of a convex polygon where `side(x, y)` is positive. */
function cut(polygon, side) {
  const kept = [];
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length];
    const [sa, sb] = [side(...a), side(...b)];
    if (sa >= 0) kept.push(a);
    if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) {
      const t = sa / (sa - sb);
      kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return kept;
}

/** Mirrors a point in a crease from the nose, `angle` from the middle. */
const mirror = (angle) => ([x, y]) => {
  const [s, c] = [Math.sin(angle), Math.cos(angle)];
  const along = x * s + y * c;
  return [2 * along * s - x, 2 * along * c - y];
};
const [overA, overB] = [mirror(Math.PI / 4), mirror(Math.PI / 8)];

/** Where a point of each sector lies once the first two folds are made. */
const FOLDED = [(p) => p, overB, (p) => overB(overA(p)), overA];

/** Triangles: x, y on the sheet, then the sector (1 to 4 from the middle outwards), whether it is wing, and the side. */
export function planeMesh() {
  const half = [[0, 0], [0.5, 0], [0.5, HEIGHT], [0, HEIGHT]];
  const sectors = [
    cut(half, (x, y) => y * T1 - x),
    cut(cut(half, (x, y) => x - y * T1), (x, y) => y - x),
    cut(cut(half, (x, y) => x - y), (x, y) => y * T3 - x),
    cut(half, (x, y) => x - y * T3),
  ];
  const data = [];
  sectors.forEach((polygon, index) => {
    const beyond = (x, y) => {
      const [fx, fy] = FOLDED[index]([x, y]);
      return fx - WING[0] - WING[1] * fy;
    };
    for (const wing of [1, 0]) {
      const facet = cut(polygon, wing ? beyond : (x, y) => -beyond(x, y));
      for (const side of [1, -1]) {
        for (let k = 1; k < facet.length - 1; k += 1) {
          for (const [x, y] of [facet[0], facet[k], facet[k + 1]]) data.push(x, y, index + 1, wing, side);
        }
      }
    }
  });
  return new Float32Array(data);
}

export const PLANE = {
  vertex: `
    layout(location = 0) in vec2 sheet; layout(location = 1) in vec3 part;
    uniform vec4 folds; uniform mat3 turn; uniform vec3 stands; uniform float size; uniform vec3 eye; uniform vec2 view;
    uniform vec3 shade; // how far the light throws a shadow for each px off the slide; above 0, the shadow's layer
    out vec3 at; out vec3 facing; out vec2 spot;
    const vec2 WING = vec2(${WING.join(', ')});
    vec3 around(vec3 p, vec3 axis, float angle) {
      return p * cos(angle) + cross(axis, p) * sin(angle) + axis * dot(axis, p) * (1.0 - cos(angle));
    }
    void main() {
      vec3 p = vec3(sheet, 0.0), n = vec3(0.0, 0.0, 1.0);
      vec3 a = vec3(sin(0.7854), cos(0.7854), 0.0), b = vec3(sin(0.3927), cos(0.3927), 0.0), c = normalize(vec3(WING.y, 1.0, 0.0));
      if (part.x > 2.5) { p = around(p, a, -folds.x); n = around(n, a, -folds.x); }
      if (part.x > 1.5 && part.x < 3.5) { p = around(p, b, -folds.y); n = around(n, b, -folds.y); }
      if (part.y > 0.5) { vec3 o = vec3(WING.x, 0.0, 0.0); p = o + around(p - o, c, -folds.w); n = around(n, c, -folds.w); }
      p = around(p, vec3(0.0, 1.0, 0.0), folds.z); n = around(n, vec3(0.0, 1.0, 0.0), folds.z);
      p.x *= part.z; n.x *= part.z;
      at = stands + turn * ((p - vec3(0.0, 0.86, -0.1)) * size);
      if (shade.z > 0.0) at = vec3(at.xy + shade.xy * at.z, 0.0);
      facing = turn * n;
      spot = vec2(sheet.x * part.z, sheet.y);
      float w = 1.0 - at.z / eye.z;
      vec2 seen = (eye.xy * w + at.xy - eye.xy) / view * 2.0 - w;
      gl_Position = vec4(seen.x, -seen.y, shade.z > 0.0 ? (0.95 - shade.z) * w : -0.5 * at.z / eye.z * w, w);
    }`,
  fragment: `
    in vec3 at; in vec3 facing; in vec2 spot; out vec4 colour;
    uniform highp vec3 eye; uniform highp vec3 shade; uniform highp vec3 stands; uniform highp float size;
    uniform float dark; uniform sampler2D print;
    void main() {
      if (shade.z > 0.0) { colour = vec4(0.0, 0.0, 0.0, dark); return; }
      vec3 v = normalize(eye - at);
      vec3 n = normalize(facing);
      bool front = dot(n, v) > 0.0;
      if (!front) n = -n;
      vec3 light = normalize(vec3(-0.35, -0.85, 0.45));
      float lit = dot(n, light);
      // Paper lets a little of the light through from behind, and no sheet is quite flat: the light falls off across it.
      float bright = 0.8 + 0.18 * max(0.0, lit) + 0.05 * max(0.0, -lit) + 0.06 * dot((at - stands).xy / size, light.xy);
      vec2 where = vec2(front ? spot.x + 0.5 : 1.5 - spot.x, spot.y) / vec2(2.0, 1.414);
      colour = vec4(texture(print, where).rgb * min(1.0, bright), 1.0);
    }`,
};

/** What is on the sheet: the wrong endings, crossed out, on its front; on its back one along each wing. */
export function printSheet(words, font, red) {
  const canvas = document.createElement('canvas');
  const px = 512;
  Object.assign(canvas, { width: 2 * px, height: Math.round(px * HEIGHT) });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  pen.fontStretch = 'extra-condensed';
  const word = (text, x, y, size, room, angle = 0) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    pen.font = `900 ${size}px ${font}`;
    const wide = pen.measureText(text).width;
    if (wide > room) {
      size *= room / wide;
      pen.font = `900 ${size}px ${font}`;
    }
    pen.fillStyle = '#000';
    pen.fillText(text, 0, size * 0.27);
    const reach = pen.measureText(text).width / 2 + size * 0.12;
    pen.rotate(-0.07);
    pen.fillStyle = red;
    pen.beginPath();
    for (const [fx, fy] of [[-1, 0.02], [-0.97, -0.05], [0.6, -0.075], [1, -0.06], [0.97, 0.03], [0.1, 0.06], [-0.9, 0.07]]) pen.lineTo(fx * reach, fy * size);
    pen.fill();
    pen.restore();
  };
  words.forEach((text, index) => word(text, px / 2, px * (0.66 + index * 0.36), px * 0.27, px * 0.8));
  // Seen from behind the sheet is mirrored, so its left wing is on the right here.
  word(words[0], px * 1.5 - px * 0.27, px * 1.03, px * 0.2, px * 0.62, Math.PI / 2);
  word(words[1] ?? words[0], px * 1.5 + px * 0.27, px * 1.03, px * 0.2, px * 0.62, -Math.PI / 2);
  return canvas;
}
