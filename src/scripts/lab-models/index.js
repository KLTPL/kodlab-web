// The Lab drawings by name: `model` in src/data/lab.ts. Each one returns its <svg> and a choreograph(timeline)
// that adds its story to a timeline (src/scripts/lab-timeline.js).
// Every drawing is 320 × 200 units. Its window is 16:10 where the screen has room and lower where it does not
// (site-lab.css), so only the band from y 20 to y 180 is sure to be seen, scaled to fit: whatever matters stays
// inside it. A 16:10 window shows the whole drawing; a lower one shows more at the sides, so backgrounds that
// fill the window (the soil, the draughts board) run on past x 0 and x 320.

import dotknijObrazu from './dotknij-obrazu.js';
import eventownik from './eventownik.js';
import grafy from './grafy.js';
import hydrosoil from './hydrosoil.js';
import openmerge from './openmerge.js';
import szachy from './szachy.js';
import warcabownik from './warcabownik.js';

export const MODELS = {
  eventownik,
  hydrosoil,
  warcabownik,
  openmerge,
  'dotknij-obrazu': dotknijObrazu,
  szachy,
  grafy,
};
