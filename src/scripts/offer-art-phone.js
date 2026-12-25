// Where the Oferta line runs on a phone (drawn by offer-art.js). The services stand one under another there, and the line
// runs under each as on ruled paper, in at the slide's left edge and out at its right. The drawings stand on it beside the
// text, and it beats through the heart as on a wide screen. Under the last, blank row it stops short: the pencil waits at
// its end, for the visitor (offer-finger.js).
// All in px from the slide's top left corner.

import { heart, Path, units } from './offer-art-layout.js';

/** The pencil's size there at most, and at size 1 how far right of its tip it leans and how high it stands. */
const PENCIL = 0.86;
const [WIDE, TALL] = [92, 120];
/** Between a text and its drawing. */
const GAP = 14;
/** How fast it draws: the higher, the sooner a stroke is done. It takes its time over the heart, which is one long stroke. */
const PACE = 0.72;
const SLOW = 1.9;
/** It sets off this many ms after most of the slide is in, when the swipe has ended: its first line is the slide's top one. */
const AFTER = 320;

/** A site in a browser window. `line` runs under it, from edge to edge of a slide `width` wide. */
function site(a, line, width) {
  const r = 12 * a.s;
  return [
    new Path().M([0, line]).L(a(250, 0), a(250, -140)).Q(a(250, -150), a(240, -150)).L(a(10, -150)).Q(a(0, -150), a(0, -140))
      .L(a(0, 0), [width, line]),
    new Path().M(a(250, -124)).L(a(0, -124)),
    new Path(true).M(a(24, -100)).L(a(108, -100)),
    new Path().M(a(24, -78)).L(a(126, -78)),
    new Path().M(a(106, -60)).L(a(24, -60)),
    new Path().M(a(34, -42)).L(a(74, -42)).A(r, r, 1, a(74, -18)).L(a(34, -18)).A(r, r, 1, a(34, -42)),
    new Path().M(a(150, -46)).L(a(150, -104), a(228, -104), a(228, -20), a(150, -20), a(150, -46))
      .L(a(176, -72), a(196, -52), a(208, -64), a(228, -44)),
  ];
}

/** A booking calendar, one day booked. */
function app(b, line, width) {
  return [
    new Path().M([0, line]).L(b(210, 0), b(210, -114)).Q(b(210, -124), b(200, -124))
      .L(b(158, -124), b(158, -134), b(158, -114), b(158, -124), b(52, -124), b(52, -134), b(52, -114), b(52, -124))
      .L(b(10, -124)).Q(b(0, -124), b(0, -114)).L(b(0, 0), [width, line]),
    new Path().M(b(210, -98)).L(b(0, -98), b(0, -65), b(210, -65), b(210, -33), b(0, -33)),
    new Path().M(b(42, 0)).L(b(42, -98), b(84, -98), b(84, 0), b(126, 0), b(126, -98), b(168, -98), b(168, 0)),
    new Path().M(b(134, -50)).L(b(144, -42), b(160, -58)),
  ];
}

/** `cols`: the services' boxes; `band`: the blank row under them; `room`: what the texts leave on their right. */
export function layoutPhone({ width, height, pad, cols, band, room }) {
  const art = room - GAP;
  const [first, second, third] = cols.map(({ bottom }) => bottom);
  const fourth = band.bottom;
  // One over another, each centred on the same line down.
  const middle = width - pad - art / 2;
  const centred = (wide, share, line) => units(middle - (art * share) / 2, line, (art * share) / wide);
  const c = centred(150, 0.72, third);
  const beat = heart(new Path().M([0, third]), (x, y) => c(x - 30, y)).L([width, third]);
  // The last line ends where the pencil stands clear of the heart.
  const size = Math.min(PENCIL, (band.height - 8) / TALL);
  const rest = [middle - (art * 0.72) / 2 - 18 - WIDE * size, fourth];
  return {
    s: PACE,
    after: AFTER,
    size,
    width,
    height,
    enter: [-0.5 * width, first],
    strokes: [
      ...site(centred(250, 1, first), first, width),
      ...app(centred(210, 0.94, second), second, width),
      Object.assign(beat, { slow: SLOW }),
      new Path().M([0, fourth]).L(rest),
    ],
    rest,
  };
}
