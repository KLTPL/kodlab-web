// HydroSoil as a toy: the ground follows the pointer that presses on it, the cloud follows the one above it and rains,
// and the water runs where the ground lets it. The water is a row of columns joined by pipes: each pipe speeds up
// towards the lower surface, and no column gives more than it holds.
// Under a finger the cloud stays in the sky, and rains for as long as it is held, wherever it is dragged. A tap on the sky
// calls it there for a shower, and one on the ground leaves a hollow.

import { clamp, loop, onEnd, story, tween } from '../motion/live.js';
import { Spring } from '../motion/spring.js';

const NS = 'http://www.w3.org/2000/svg';
const LEFT = -200;
const STEP = 4;
const COUNT = 181; // columns, to x = 520
const PULL = 2600; // how hard a difference in level drives a pipe
const BRUSH = 30; // the reach of a dig, in the drawing's units
const [HIGHEST, LOWEST] = [62, 176];
const DROP = 5.5; // how much water a drop brings
const LEVELS = [[126, 30, 170], [129, 168, 308]]; // the story's ponds: level, from, to
const SHOWER = 1400; // ms of rain from one press of the button, or a tap
const CLOUD = { y: 36, half: 30, high: 16 }; // its middle, and its size from there
const HOLLOW = { deep: 20, ms: 260 };
const TAP = 5; // a finger that has moved less than this has tapped

export default function field(svg, signal, by) {
  const line = svg.querySelector(':scope > path:not([class])');
  const original = line.getAttribute('d');
  const [air, soil] = ['air', 'soil'].map((name) => svg.querySelector(`#lab-hydro-${name} path`));
  const clips = [air, soil].map((path) => path.getAttribute('d'));
  const ponds = svg.querySelectorAll('.pond');
  const cloud = svg.querySelector('.cloud');
  const crops = [...svg.querySelectorAll('.crops path')].map((path) => {
    const [, x, y] = path.getAttribute('d').match(/^M([-\d.]+) ([-\d.]+)/).map(Number);
    return { path, x, y, angle: new Spring({ response: 0.5, damping: 0.35 }) };
  });

  const layer = document.createElementNS(NS, 'g');
  layer.setAttribute('clip-path', 'url(#lab-hydro-air)');
  layer.innerHTML = '<path class="water" stroke="none" /><path />';
  const [body, surface] = layer.children;
  const rain = document.createElementNS(NS, 'path');
  rain.style.strokeWidth = '1.5';
  line.before(layer);
  line.after(rain);
  for (const pond of ponds) pond.style.display = 'none';

  const ground = new Float32Array(COUNT);
  const water = new Float32Array(COUNT);
  const flow = new Float32Array(COUNT + 1);
  const length = line.getTotalLength();
  for (let i = 0; i <= 2400; i += 1) {
    const { x, y } = line.getPointAtLength((i / 2400) * length);
    ground[clamp(Math.round((x - LEFT) / STEP), 0, COUNT - 1)] = y;
  }
  for (const [level, from, to] of LEVELS) {
    for (let i = 0; i < COUNT; i += 1) {
      const x = LEFT + i * STEP;
      if (x > from && x < to) water[i] = Math.max(0, ground[i] - level);
    }
  }
  const column = (x) => clamp(Math.round((x - LEFT) / STEP), 1, COUNT - 2);

  let drops = [];
  let pointer = null;
  let pressed = null; // 'dig' or 'pour'
  let start = null; // where the finger came down, and how far from the cloud's middle it has it
  let owed = 0;
  let shower = 0;
  const cloudX = new Spring({ response: 0.35, damping: 0.8, value: 86 });
  const cloudIn = new Spring({ response: 0.35, damping: 1 });

  function flowOn(h) {
    for (let i = 1; i < COUNT; i += 1) {
      const push = (ground[i] - water[i]) - (ground[i - 1] - water[i - 1]); // y grows downwards
      flow[i] = (flow[i] + PULL * push * h) * 0.9975;
      const [giver, sign] = flow[i] > 0 ? [i - 1, 1] : [i, -1];
      flow[i] = sign * Math.min(Math.abs(flow[i]), (water[giver] * STEP * 0.45) / h);
    }
    for (let i = 1; i < COUNT - 1; i += 1) water[i] = Math.max(0, water[i] + ((flow[i] - flow[i + 1]) * h) / STEP);
    water[0] = 0;
    water[COUNT - 1] = 0;
  }

  const wake = loop(signal, (dt) => {
    const sky = pointer && pressed !== 'dig' && (by.finger || isSky(pointer));
    cloudIn.target = sky || by.finger ? 1 : 0;
    if (sky) cloudX.target = pointer.x;
    for (const spring of [cloudX, cloudIn]) spring.step(dt);
    if (sky && cloudIn.value > 0.7) owed += dt * (pressed === 'pour' ? 110 : 16);
    for (; owed >= 1; owed -= 1) drops.push({ x: cloudX.value + (Math.random() - 0.5) * 52, y: 50 + Math.random() * 6, v: 90 });
    for (const drop of drops) {
      drop.v += 420 * dt;
      drop.y += drop.v * dt;
      drop.x -= 0.16 * drop.v * dt;
      const i = column(drop.x);
      if (drop.y < ground[i] - water[i]) continue;
      drop.gone = true;
      water[i] += DROP / STEP / 2;
      water[i + 1] += DROP / STEP / 2;
    }
    drops = drops.filter(({ gone }) => !gone);
    for (let s = 0; s < 6; s += 1) flowOn(dt / 6);
    let busy = Boolean(sky) || drops.length > 0 || pressed || !cloudIn.resting(0.01);
    for (let i = 0; i < COUNT; i += 1) busy ||= Math.abs(flow[i]) > 1.5;
    for (const crop of crops) {
      const i = column(crop.x);
      crop.angle.target = water[i] > 7 ? 52 : clamp(flow[i] * 0.05, -25, 25);
      crop.angle.step(dt);
      busy ||= !crop.angle.resting(0.2);
    }
    draw();
    return Boolean(busy);
  });

  function draw() {
    let d = '';
    for (let i = 0; i < COUNT; i += 1) d += `${i ? 'L' : 'M'}${LEFT + i * STEP} ${ground[i].toFixed(1)}`;
    line.setAttribute('d', d);
    air.setAttribute('d', `${d}V-100H-200Z`);
    soil.setAttribute('d', `${d}V300H-200Z`);
    // Each stretch of water runs one column into the banks, where the ground cuts it off.
    let [fill, top] = ['', ''];
    for (let i = 1; i < COUNT; i += 1) {
      if (water[i] < 0.35) continue;
      let end = i;
      while (end + 1 < COUNT && water[end + 1] >= 0.35) end += 1;
      const level = (k) => ground[k] - water[k];
      let stretch = `M${LEFT + (i - 1.5) * STEP} ${level(i).toFixed(2)}`;
      for (let k = i; k <= end; k += 1) stretch += `L${LEFT + k * STEP} ${level(k).toFixed(2)}`;
      stretch += `L${LEFT + (end + 1.5) * STEP} ${level(end).toFixed(2)}`;
      top += stretch;
      fill += `${stretch}V220H${LEFT + (i - 1.5) * STEP}Z`;
      i = end + 1;
    }
    body.setAttribute('d', fill);
    surface.setAttribute('d', top);
    rain.setAttribute('d', drops.map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}l-1.6 9`).join(''));
    cloud.style.opacity = clamp(cloudIn.value, 0, 1);
    cloud.setAttribute('transform', `translate(${(cloudX.value - 30).toFixed(1)} ${(22 + 10 * (1 - cloudIn.value)).toFixed(1)})`);
    for (const { path, x, y, angle } of crops) path.setAttribute('transform', `translate(0 ${(ground[column(x)] - y).toFixed(1)}) rotate(${angle.value.toFixed(1)} ${x} ${y})`);
  }

  function dig({ x, y }) {
    const centre = column(x);
    const by = clamp(y, HIGHEST, LOWEST) - ground[centre];
    const reach = Math.ceil(BRUSH / STEP);
    for (let i = centre - reach; i <= centre + reach; i += 1) {
      if (i < 1 || i > COUNT - 2) continue;
      const near = (1 + Math.cos((Math.PI * (i - centre)) / (reach + 1))) / 2;
      ground[i] = clamp(ground[i] + by * near, HIGHEST, LOWEST);
    }
  }
  const isSky = ({ x, y }) => y <= ground[column(x)] - 8;
  const onCloud = ({ x, y }) => Math.abs(x - cloudX.value) < CLOUD.half + by.slack / 2 && Math.abs(y - CLOUD.y) < CLOUD.high + by.slack / 2;
  const aim = (point) => { svg.style.cursor = isSky(point) ? 'none' : 'grab'; };

  /** Rain where the pointer is, for a while after it has gone. */
  function pour() {
    clearTimeout(shower);
    pressed = 'pour';
    shower = setTimeout(() => {
      pointer = null;
      pressed = null;
    }, SHOWER);
    wake();
  }
  /** The ground gives way under a tap. */
  function sink({ x }) {
    let sunk = 0;
    story(signal, () => tween(HOLLOW.ms, (t) => {
      const deep = HOLLOW.deep * t * (2 - t);
      dig({ x, y: ground[column(x)] + deep - sunk });
      sunk = deep;
      wake();
    }, signal));
  }

  onEnd(signal, () => {
    clearTimeout(shower);
    line.setAttribute('d', original);
    [air, soil].forEach((path, index) => path.setAttribute('d', clips[index]));
    for (const pond of ponds) pond.style.removeProperty('display');
    for (const { path } of crops) path.removeAttribute('transform');
    cloud.style.removeProperty('opacity');
    cloud.setAttribute('transform', 'translate(56 22)');
    svg.style.removeProperty('cursor');
    layer.remove();
    rain.remove();
  });
  draw();
  wake();

  return {
    move(point) {
      if (by.finger && pressed === 'pour') point = { x: point.x + start.grip, y: point.y };
      else if (!pointer) cloudX.jump(point.x);
      const last = pointer;
      pointer = point;
      if (pressed === 'dig') {
        // Along the way, not only where the pointer reports itself.
        const steps = Math.max(1, Math.ceil(Math.abs(point.x - last.x) / STEP));
        for (let s = 1; s <= steps; s += 1) dig({ x: last.x + ((point.x - last.x) * s) / steps, y: last.y + ((point.y - last.y) * s) / steps });
      } else aim(point);
      wake();
    },
    down(point) {
      clearTimeout(shower);
      start = { ...point, grip: by.finger && onCloud(point) ? cloudX.value - point.x : 0 };
      pointer = { x: point.x + start.grip, y: point.y };
      pressed = isSky(point) ? 'pour' : 'dig';
      if (pressed === 'dig') svg.style.cursor = 'grabbing';
      wake();
    },
    up(point) {
      const tapped = by.finger && Math.hypot(point.x - start.x, point.y - start.y) < TAP;
      if (tapped && pressed === 'pour') {
        pour();
        return;
      }
      if (tapped) sink(point);
      pressed = null;
      if (by.finger) pointer = null;
      else aim(point);
    },
    leave() {
      pointer = null;
      pressed = null;
    },
    /** A shower over the field, each one a little further on. */
    act() {
      pointer = { x: 60 + ((pointer?.x ?? cloudX.value) + 47) % 200, y: 40 };
      pour();
    },
    reach(point) {
      if (onCloud(point)) return 'hold';
      return isSky(point) ? 'tap' : 'surface';
    },
    /** The cloud, across the field. */
    hint() {
      const x = cloudX.value;
      return { path: [{ x, y: CLOUD.y }, { x: x < 160 ? 214 : 96, y: CLOUD.y }] };
    },
  };
}
