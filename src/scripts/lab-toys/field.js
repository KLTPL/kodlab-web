// HydroSoil as a toy: the ground follows the pointer that presses on it, the cloud follows the one above it and rains,
// and the water runs where the ground lets it. The water is a row of columns joined by pipes: each pipe speeds up
// towards the lower surface, and no column gives more than it holds.

import { clamp, loop, onEnd } from '../motion/live.js';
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
const SHOWER = 1400; // ms of rain from one press of the button

export default function field(svg, signal) {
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
    const sky = pointer && pressed !== 'dig' && pointer.y < ground[column(pointer.x)] - 8;
    cloudIn.target = sky ? 1 : 0;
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
  const aim = ({ x, y }) => { svg.style.cursor = y > ground[column(x)] - 8 ? 'grab' : 'none'; };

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

  return {
    move(point) {
      if (!pointer) cloudX.jump(point.x);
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
      pointer = point;
      pressed = point.y > ground[column(point.x)] - 8 ? 'dig' : 'pour';
      if (pressed === 'dig') svg.style.cursor = 'grabbing';
      wake();
    },
    up(point) {
      pressed = null;
      aim(point);
    },
    leave() {
      pointer = null;
      pressed = null;
    },
    /** A shower over the field, each one a little further on. */
    act() {
      clearTimeout(shower);
      pointer = { x: 60 + ((pointer?.x ?? cloudX.value) + 47) % 200, y: 40 };
      pressed = 'pour';
      shower = setTimeout(() => {
        pointer = null;
        pressed = null;
      }, SHOWER);
      wake();
    },
  };
}
