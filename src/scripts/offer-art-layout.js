// Where the Oferta line runs, for the slide's current size (drawn by src/scripts/offer-art.js). One line comes in
// at the slide's left edge, passes through a drawing under each service and turns down past the heading. Each
// drawing is set in its own units: x from its left edge, y from the line, negative up. s turns units into px.

const SITE = 340; // a site, and the same site on a phone
const APP = 210; // a booking calendar, with its database under the line
const CARE = 180; // a heart, and its beat
const RUNOUT = 48; // how far the line runs on past the heart before it turns down
const GAP = 40; // between the drawings, when the services stack
const MAX_SCALE = 2.2;

// The pencil, against the drawings, and how far right of its tip it leans when it rests: it is 134 units long and
// held at 35°, plus half its width.
const PENCIL = 1.3;
const REACH = 89 * PENCIL;

const round = (n) => Math.round(n * 10) / 10;
const point = ([x, y]) => `${round(x)} ${round(y)}`;

export class Path {
  d = '';

  constructor(thick = false) {
    this.thick = thick;
  }

  M(p) {
    this.d += `M${point(p)}`;
    return this;
  }

  L(...points) {
    for (const p of points) this.d += `L${point(p)}`;
    return this;
  }

  Q(control, p) {
    this.d += `Q${point(control)} ${point(p)}`;
    return this;
  }

  C(c1, c2, p) {
    this.d += `C${point(c1)} ${point(c2)} ${point(p)}`;
    return this;
  }

  // An elliptical arc, its radii in px.
  A(rx, ry, sweep, p) {
    this.d += `A${round(rx)} ${round(ry)} 0 0 ${sweep} ${point(p)}`;
    return this;
  }
}

// Maps a drawing's units to px, from its left edge on the line.
export const units = (left, line, s) => Object.assign((x, y) => [left + x * s, line + y * s], { s });

// Strony internetowe: a site in a browser window, then the same site on a phone. The line goes in at the window's
// left edge and out at the phone's right edge.
function site(a, line) {
  const r = 11 * a.s;
  return [
    new Path().M([0, line]).L(a(0, 0), a(0, -65)).Q(a(0, -75), a(10, -75)).L(a(240, -75)).Q(a(250, -75), a(250, -65))
      .L(a(250, -50), a(0, -50), a(0, 65)).Q(a(0, 75), a(10, 75)).L(a(240, 75)).Q(a(250, 75), a(250, 65))
      .L(a(250, -50)),
    new Path(true).M(a(24, -26)).L(a(116, -26)),
    new Path().M(a(24, -4)).L(a(136, -4)),
    new Path().M(a(35, 22)).L(a(69, 22)).A(r, r, 1, a(69, 44)).L(a(35, 44)).A(r, r, 1, a(35, 22)),
    new Path().M(a(158, 30)).L(a(158, -30), a(228, -30), a(228, 52), a(158, 52), a(158, 30))
      .L(a(178, 6), a(194, 24), a(206, 12), a(228, 34)),
    new Path().M(a(250, 0)).L(a(280, 0), a(280, -50)).Q(a(280, -62), a(292, -62)).L(a(328, -62))
      .Q(a(340, -62), a(340, -50)).L(a(340, 50)).Q(a(340, 62), a(328, 62)).L(a(292, 62)).Q(a(280, 62), a(280, 50))
      .L(a(280, 0)),
    new Path().M(a(302, -52)).L(a(318, -52)),
    new Path(true).M(a(290, -36)).L(a(316, -36)),
    new Path().M(a(290, -20)).L(a(330, -20), a(330, 34), a(290, 34), a(290, -20)),
  ];
}

// Aplikacje webowe: a booking calendar standing on the line, one day booked, and under the line the database it
// keeps the bookings in.
function app(a, b) {
  const rx = 40 * b.s;
  const ry = 10 * b.s;
  return [
    new Path().M(a(340, 0)).L(b(0, 0), b(210, 0), b(210, -86)).Q(b(210, -96), b(200, -96))
      .L(b(158, -96), b(158, -106), b(158, -86), b(158, -96), b(52, -96), b(52, -106), b(52, -86), b(52, -96))
      .L(b(10, -96)).Q(b(0, -96), b(0, -86)).L(b(0, 0), b(0, -70), b(210, -70)),
    new Path().M(b(210, -47)).L(b(0, -47), b(0, -23), b(210, -23)),
    new Path().M(b(168, -70)).L(b(168, 0), b(126, 0), b(126, -70), b(84, -70), b(84, 0), b(42, 0), b(42, -70)),
    new Path().M(b(134, -35)).L(b(144, -28), b(160, -42)),
    new Path().M(b(105, 0)).L(b(105, 16)).A(rx, ry, 0, b(105, 36)).A(rx, ry, 0, b(105, 16)).A(rx, ry, 0, b(65, 26))
      .L(b(65, 72)).A(rx, ry, 0, b(145, 72)).L(b(145, 26)),
    new Path().M(b(65, 49)).A(rx, ry, 0, b(145, 49)),
  ];
}

// Opieka po starcie: the line, a path that has come this far, draws a heart, then beats across it.
export function heart(path, c) {
  return path.L(c(30, 0))
    .C(c(30, -38), c(52, -62), c(70, -62)).C(c(88, -62), c(100, -50), c(105, -38))
    .C(c(110, -50), c(122, -62), c(140, -62)).C(c(158, -62), c(180, -38), c(180, 0))
    .C(c(180, 34), c(142, 56), c(105, 86)).C(c(68, 56), c(30, 34), c(30, 0))
    .L(c(54, 0)).Q(c(61, -12), c(68, 0)).L(c(78, 0), c(84, 10), c(94, -74), c(103, 46), c(110, 0), c(124, 0))
    .C(c(128, -18), c(142, -18), c(146, 0)).L(c(CARE, 0));
}

// box: the slide's size and padding, the service columns, the band between them and the heading, the heading's
// right edge and its last baseline, all in px from the slide's top left corner.
export function layoutArt(box) {
  const { width, pad, cols, band } = box;
  const line = band.top + band.height / 2;
  const fit = (band.height * 0.9) / 200;
  // On a phone the services stack, so the drawings line up across the band instead of under them.
  const stacked = cols[1].top >= cols[0].bottom;
  let s;
  let lefts;
  if (stacked) {
    s = Math.min(fit, MAX_SCALE, (width - pad * 1.5) / (SITE + APP + CARE + 2 * GAP + RUNOUT + REACH));
    lefts = [pad, pad + (SITE + GAP) * s, pad + (SITE + APP + 2 * GAP) * s];
  } else {
    s = Math.min(fit, MAX_SCALE, cols[0].width / SITE, cols[1].width / APP,
      (width - pad / 2 - cols[2].left) / (CARE + RUNOUT + REACH));
    // Each drawing centred under its service; the heart only as far right as leaves room to turn down and rest.
    lefts = cols.map((col, i) => col.left + (col.width - [SITE, APP, CARE][i] * s) / 2);
    lefts[2] = Math.min(lefts[2], width - pad / 2 - (CARE + RUNOUT + REACH) * s);
  }
  const [a, b, c] = lefts.map((left) => units(left, line, s));
  const last = heart(new Path().M(b(210, 0)), c);
  const after = c(CARE + RUNOUT, 0)[0];
  let rest;
  if (stacked) {
    rest = [after, line];
    last.L(rest);
  } else {
    // Down past the heading, to its last baseline: the pencil that drew the line stops there.
    const x = Math.min(Math.max(after, box.headingRight + Math.max(32, 40 * s)), width - pad / 2 - REACH * s);
    const r = Math.min(28 * s, x - c(CARE, 0)[0]);
    rest = [x, box.baseline];
    last.L([x - r, line]).Q([x, line], [x, line + r]).L(rest);
  }
  return {
    s,
    size: s * PENCIL,
    width,
    height: box.height,
    enter: [-REACH * s * 2, line + 60 * s],
    strokes: [...site(a, line), ...app(a, b), last],
    rest,
  };
}
