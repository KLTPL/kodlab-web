// The Lab's drawings as toys, by the plate's `data-model`. Each is a function of the drawing's <svg> and a signal that
// ends with it: it takes over from the story's last frame and puts that back at the end. It returns how it answers the
// visitor: `move`, `down` and `up` take a point in the drawing's own units, `leave` when the pointer goes, and `act` is
// what a press of the plate's keyboard button does. Each answers a mere move of the mouse, so nobody needs to be told.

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
