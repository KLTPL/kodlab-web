// What every Lab project must bring, checked by `pnpm check` and never shipped: a drawing (../lab-models/index.js) and a
// toy (./index.js) that answers a mouse and a finger alike. A new name in LabModel (src/data/lab.ts) fails the check until
// it has both, whole. How to add a project: "Adding a Lab project" in CLAUDE.md.

import type { LabModel } from "../../data/lab";
import { MODELS } from "../lab-models/index.js";
import { TOYS } from "./index.js";

/** A place in the drawing's own units: 320 × 200. */
export interface Point {
  x: number;
  y: number;
}

/** Who is playing now. It changes under the toy, which reads it when it needs it. */
export interface By {
  /** A finger, which can neither hover nor see what waits for one: whatever can be taken has to stand in view. */
  finger: boolean;
  /** How far beside a thing a finger still has it, in the drawing's units. 0 for a mouse. */
  slack: number;
  /** It is only the hand that shows how to play: no sound, which a browser allows nobody but the visitor. */
  hand: boolean;
}

/**
 * What a finger is shown: the hand comes to the path's first point, presses there, goes along the rest and lets go. The
 * toy answers it as it would a finger. One point is a tap. Then the hand waits at the first point of the next hint.
 * With a mouse the hand plays one toy, as a mouse would, and goes (../lab-demo.js).
 */
export interface Hint {
  path: Point[];
}

export interface Toy {
  /** The mouse over the drawing, pressed or not, or a finger that has hold of something. */
  move(point: Point): void;
  down(point: Point): void;
  up(point: Point): void;
  /** The mouse has gone. */
  leave(): void;
  /** One move, played for the visitor: what the plate's keyboard button does. */
  act(): void;
  /**
   * What a finger that comes down here gets: "hold", something loose, which it takes whichever way it goes; "surface",
   * something to rub or dig, where a quick sideways swipe still turns the plate; "tap", a place that answers a tap only;
   * or nothing.
   */
  reach(point: Point): string | undefined;
  /** What to show next, from how things stand; null while the toy is busy. */
  hint(): Hint | null;
}

export type MakeToy = (svg: SVGSVGElement, signal: AbortSignal, by: By) => Toy;

TOYS satisfies Record<LabModel, MakeToy>;
MODELS satisfies Record<LabModel, () => { svg: SVGSVGElement; choreograph(timeline: unknown): void }>;
