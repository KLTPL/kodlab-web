// The plane's place on the slide, in the slide's px: where it rests and how big it is, the room the pen has for its mark, and
// the way it flies when no hand aims it.

import { clamp } from '../motion/live.js';
import { plan } from './flight.js';

/** Its nose and its tail, in its widths from its middle. The line starts at the nose, and a throw pushes it as far. */
export const NOSE = 0.8;
const TAIL = 0.6;
/** The most room the mark gets beside it, in its widths, and how tall the mark is. */
const BESIDE = 1.2;
const MARK = 0.72;
/** The least empty height it can rest in, in px, and its least width. */
const LEAST = 72;
const SMALLEST = 90;
/** Its own way is to the left and down, by the first of these many degrees that keeps every loop in sight. */
const DOWN = [20, 30, 40, 50, 60];

/**
 * `field` is the slide with `span`, the plane's width as it flies over it; `unit` its width at rest, nearer to the visitor;
 * `home` where its middle rests; `ahead` its own way, a unit vector; `mark` the middle of the mark, how tall it is and the
 * room it has to fit. Null where the slide has no room for the plane, as on the shortest phones.
 */
export function layout(section) {
  const [heading, text] = [section.querySelector('h2'), section.querySelector('.about')];
  const [wide, tall, margin] = [section.offsetWidth, section.offsetHeight, heading.offsetLeft];
  // The empty corner over the text; on a phone the gap between the heading and the text.
  const corner = text.offsetLeft >= margin + heading.offsetWidth;
  const roof = corner ? 0 : heading.offsetTop + heading.offsetHeight;
  const gap = text.offsetTop - roof;
  if (gap < LEAST) return null;
  const field = { span: Math.min(tall / 7.5, wide / 7.2), wide, tall };
  // The corner holds the plane and the mark behind it: over the middle of the text, or further left to make room.
  const [start, end] = [text.offsetLeft, wide - margin];
  const across = corner ? (end - start) / (NOSE + TAIL + 1) : Infinity;
  const unit = clamp(Math.min(0.17 * wide, 0.6 * gap, across), SMALLEST, Math.max(SMALLEST, 0.24 * tall));
  const over = Math.max(start + NOSE * unit, Math.min(start + text.offsetWidth * 0.45, end - (TAIL + BESIDE) * unit));
  const home = { x: corner ? over : wide * 0.6, y: roof + gap * 0.5 };

  // The mark stands behind the tail; on a phone, where that is the slide's edge, before the nose.
  const from = corner ? home.x + TAIL * unit : Math.max(margin, home.x - (NOSE + BESIDE) * unit);
  const to = corner ? Math.min(end, from + BESIDE * unit) : home.x - NOSE * unit;
  const mark = { x: (from + to) / 2, y: home.y, tall: MARK * unit, room: [to - from, gap] };

  const ways = DOWN.map((degrees) => (degrees * Math.PI) / 180).map((angle) => ({ x: -Math.cos(angle), y: Math.sin(angle) }));
  const inSight = (way) => plan({ ...home, way, strength: 1, side: -1, lead: NOSE * unit }, field).points.every(({ y }) => y > 0);
  return { field, unit, home, ahead: ways.find(inSight) ?? ways.at(-1), mark };
}
