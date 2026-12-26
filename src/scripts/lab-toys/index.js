// The Lab's drawings as toys, by the plate's `data-model`. Each is a function of the drawing's <svg> and a signal that
// ends with it: it takes over from the story's last frame and puts that back at the end. It returns how it answers the
// visitor, a mouse and a finger alike: contract.ts says what every one must bring, and `pnpm check` holds it to that. Each
// answers a mere move of the mouse; a finger is shown what to do (../lab-hand.js), and with a mouse one of them is shown,
// for all (../lab-demo.js).

import branch from './branch.js';
import draughts from './draughts.js';
import field from './field.js';
import graph from './graph.js';
import knight from './knight.js';
import painting from './painting.js';
import seats from './seats.js';

export const TOYS = {
  eventownik: seats,
  hydrosoil: field,
  warcabownik: draughts,
  openmerge: branch,
  'dotknij-obrazu': painting,
  szachy: knight,
  grafy: graph,
};
