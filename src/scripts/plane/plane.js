// The paper plane on O mnie: a sheet with the wrong endings on it folds itself into a plane, and it is the visitor's. Pull it
// back and a dashed line shows the flight it would make, loops and all; let go and it flies that line, out of the slide.
// The red pen marks the flight, as at school, and the plane comes back to be thrown again.
// The hand: hand.js, on a button: grip.js. How it flies: flight.js. Its place: layout.js. How it moves: body.js. How it
// looks: scene.js, model.js, line.js. The mark: grade.js. How it asks to be thrown: invite.js.

import { topOf } from '../jump.js';
import { loop, onEnd, scroller, story, wait } from '../motion/live.js';
import { Spring } from '../motion/spring.js';
import { makeBody } from './body.js';
import { along, plan, rate } from './flight.js';
import { makeGrade } from './grade.js';
import { makeGrip } from './grip.js';
import { makeHand } from './hand.js';
import { invite } from './invite.js';
import { layout, NOSE } from './layout.js';
import { makeScene } from './scene.js';

/** How hard it is drawn back under the pointer, and by each click in turn. */
const INVITED = 0.56;
const CLICKS = [0.74, 0.58, 1];
/** The hand's way of drawing it back. */
const BACK = 0.34;
/** How far it goes when it is drawn back by itself, as a share of the longest pull, and when it asks to be thrown. */
const [NEAR, FAR] = [0.3, 0.55];

/** Makes the plane over `section`. Null where there is no WebGL 2. */
export function makePlane(live, section, { throw: name, ...marks }) {
  const scene = makeScene(live, section, JSON.parse(section.querySelector('h2').dataset.reel));
  if (!scene) return null;
  const grade = makeGrade(live, section, marks);
  // Under a mouse, or found with the keyboard, it is drawn back a little and the line shows where a click sends it.
  const { grip, invited, fit, put } = makeGrip(live, section, name, () => {
    // It asks until the visitor comes to it. Otherwise, drawn further back, it is throwing itself.
    if (state !== 'resting' || !(asking ? invited() : drawn.target <= INVITED)) return;
    if (asking) anew();
    drawBack(invited() ? INVITED : 0);
  });

  let state = 'away'; // away, folding, resting, held, flying, gone or returning
  let { field, unit, home, ahead } = {}; // see layout.js
  let clock = 0;
  let flight = null;
  let flown = null; // where on the flight it is
  let swing = 0; // how far its nose was off its way when it was let go
  let caught = false; // the hand took it from the air
  let clicks = 0;
  let asking = false; // to be thrown (invite.js)
  let folded = () => {};
  let came = false; // the visitor has seen it come, or would have, had there been room
  let run = new AbortController(); // of what it does by itself, until a hand takes it
  const body = makeBody();
  const { x, y } = body;
  const drawn = new Spring({ response: BACK }); // how hard it is drawn back by itself
  const out = new Spring({ response: 0.42 }); // how much of the line is out

  const size = () => unit + (field.span - unit) * body.far.value;
  const reach = () => 0.75 * unit;

  /** False where there is no room for it. */
  function measure() {
    const at = layout(section);
    if (!at) return false;
    ({ field, unit, home, ahead } = at);
    scene.fit(field.wide, field.tall);
    grade.place(at.mark);
    fit(unit);
    return true;
  }

  /** Stops what it was doing by itself, and returns the signal of what it does next. */
  function anew() {
    run.abort(new DOMException('Interrupted', 'AbortError'));
    run = new AbortController();
    asking = false;
    return AbortSignal.any([live, run.signal]);
  }

  function drawBack(target, response = BACK) {
    Object.assign(drawn, { target, response });
    wake();
  }

  /** Works out the flight it would make if it were let go now, and lays the line along it. */
  function lay({ way, strength }) {
    if (body.side * way.x < -0.2) body.face(-body.side);
    flight = plan({ x: x.value, y: y.value, way, strength, side: body.side, lead: NOSE * unit }, field);
    scene.lay(flight.points, Math.max(2.5, 0.028 * field.span));
  }

  function launch(aim) {
    grade.wipe();
    lay(aim);
    state = 'flying';
    clock = 0;
    flown = along(flight.points, 0);
    swing = body.swing(flown.climb);
    [body.off.target, body.far.target, out.target] = [0.75, 1, 1];
    drawn.jump(0);
    wake();
  }

  /** Off the slide: the pen marks the flight, and the plane comes back for another. */
  function leave() {
    state = 'gone';
    grip.classList.add('is-gone');
    const signal = anew();
    story(signal, async () => {
      await wait(260, signal);
      await grade.write(rate(flight, field));
      signal.throwIfAborted();
      state = 'returning';
      grip.classList.remove('is-gone');
      body.face(-1);
      body.climb.target = 0;
      body.settle();
      out.jump(0);
      Object.assign(x, { value: field.wide + unit, target: home.x, velocity: -8 * unit, response: 1.3 });
      Object.assign(y, { value: home.y + 0.5 * unit, target: home.y, velocity: -1.4 * unit, response: 1.2 });
      body.far.target = 0;
      wake();
    });
  }

  function rest() {
    state = 'resting';
    for (const spring of [x, y]) spring.response = 0.4;
    body.face(-1);
    [body.off.target, body.far.target] = [0.28, 0];
    drawBack(invited() ? INVITED : 0);
    folded();
  }

  /** What it is doing, `dt` seconds on. */
  function move(dt) {
    body.step(dt, state === 'flying');
    if (state === 'folding') {
      if (body.fold(clock)) {
        grip.hidden = false;
        rest();
      }
    } else if (state === 'flying') {
      flown = along(flight.points, clock, flown.index);
      x.jump(flown.x);
      y.jump(flown.y);
      body.climb.jump(flown.climb + swing * Math.exp(-9 * clock));
      if (clock >= flight.points.at(-1).at) leave();
    } else if (state === 'returning') {
      if (Math.hypot(x.velocity, y.velocity) > 0.5 * unit) body.point(x.velocity, y.velocity);
      else body.point(body.side, -0.12);
      if ([x, y].every((spring) => spring.resting(0.5))) rest();
    } else if (state === 'held') {
      const aim = hand.aim();
      out.target = aim ? 1 : 0;
      if (aim) {
        lay(aim);
        body.point(aim.way.x, aim.way.y);
      }
    } else if (state === 'resting') {
      const back = (asking ? FAR : NEAR) * reach() * drawn.value;
      [x.target, y.target] = [home.x - ahead.x * back, home.y - ahead.y * back];
      const taut = drawn.target > 0;
      out.target = taut ? 1 : 0;
      if (taut || out.value > 0.01) lay({ way: ahead, strength: Math.max(0.35, drawn.value) });
      if (taut) body.point(ahead.x, ahead.y);
      else body.point(-1, -0.12);
    }
  }

  const wake = loop(live, (dt) => {
    clock += dt;
    for (const spring of [drawn, out]) spring.step(dt);
    if (state !== 'away' && state !== 'gone') move(dt);
    if (state === 'away' || state === 'gone') {
      scene.draw(null, [0, 0]);
      return false;
    }
    const nose = (state === 'flying' ? flown.far : 0) + NOSE * size();
    scene.draw(body.pose(size()), flight ? [nose, out.value * (flight.points.at(-1).far + 1)] : [0, 0]);
    // The grip goes where the plane does, to be caught. At home it keeps still, or it would slip from under the pointer that
    // has just drawn the plane back; and so it does for the keyboard, whose frame stays in one place.
    put(state === 'resting' || grip.matches(':focus-visible') ? home : { x: x.value, y: y.value });
    // In a swing the line is in: it comes out again when the hand slows down, which no event tells.
    if (state === 'held' && hand.swings()) return true;
    return !['resting', 'held'].includes(state) || !body.resting() || !drawn.resting() || !out.resting();
  });

  /** It is drawn back by itself, as a hand would, and let go. */
  function throwIt() {
    const signal = anew();
    drawBack(CLICKS[clicks % CLICKS.length]);
    clicks += 1;
    story(signal, async () => {
      await wait(380, signal);
      launch({ way: ahead, strength: drawn.value });
    });
  }

  /** Asks to be thrown, until the visitor comes to it. */
  function ask() {
    const signal = anew();
    asking = true;
    story(signal, () => invite(signal, section, body, drawBack));
  }

  const hand = makeHand(live, grip, {
    reach,
    span: () => field.span,
    side: () => body.side,
    take() {
      caught = state !== 'resting';
      anew();
      state = 'held';
      for (const spring of [x, y]) Object.assign(spring, { response: 0.09, target: spring.value });
      [body.off.target, body.far.target] = [0.6, 0];
      drawn.jump(0);
      wake();
      return { x: x.value, y: y.value };
    },
    hold(atX, atY) {
      [x.target, y.target] = [atX, atY];
      wake();
    },
    letGo(aim) {
      if (aim) launch(aim);
      else if (caught) {
        state = 'returning';
        Object.assign(x, { target: home.x, response: 0.5 });
        Object.assign(y, { target: home.y, response: 0.5 });
        out.target = 0;
        wake();
      } else rest();
    },
    click() { if (state === 'resting') throwIt(); },
    turn: () => scroller().scrollTo({ top: topOf(section.nextElementSibling), behavior: 'smooth' }),
  });

  function vanish() {
    anew();
    hand.drop();
    state = 'away';
    grip.hidden = true;
    grip.classList.remove('is-gone');
    grade.wipe();
    wake();
  }

  const sizes = new ResizeObserver(() => {
    // The first report is of the size it has already, and may come while it folds.
    const same = state !== 'away' && field.wide === section.offsetWidth && field.tall === section.offsetHeight;
    if (!came || same) return;
    // Whatever it was doing, that was on another slide: it is at home on this one, if there is room.
    vanish();
    if (!measure()) return;
    body.fold(Infinity);
    grip.hidden = false;
    rest();
    body.point(-1, -0.12);
    [x.target, y.target] = [home.x, home.y];
    body.settle();
    for (const spring of [drawn, out]) spring.jump(0);
  });
  sizes.observe(section);
  onEnd(live, () => sizes.disconnect());

  return {
    /** It comes in as a sheet and folds itself. Resolves once it is a plane, and the visitor's. */
    async enter(signal) {
      came = true;
      if (!measure()) return;
      anew();
      state = 'folding';
      clock = 0;
      flight = null;
      body.face(-1);
      [body.off.target, body.far.target, body.air.target, body.climb.target] = [0.5, 0, 0, 0];
      body.settle();
      for (const spring of [drawn, out]) spring.jump(0);
      Object.assign(x, { value: field.wide + unit, target: home.x, response: 0.75 });
      Object.assign(y, { value: home.y - 0.15 * unit, target: home.y + 0.15 * unit, response: 0.75 });
      wake();
      await new Promise((resolve, reject) => {
        folded = resolve;
        onEnd(signal, () => reject(signal.reason));
      });
      if (!invited()) ask();
    },
    /** As before it came. */
    hide() {
      came = false;
      vanish();
    },
  };
}
