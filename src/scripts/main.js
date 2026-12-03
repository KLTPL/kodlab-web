// Entry point. The page arrives as plain HTML; nothing here changes how it looks until the
// visitor clicks the one link on it.

import { build, isBuilding, skip, unbuild } from './build.js';
import { refit } from './fit.js';
import { mountPeek } from './peek.js';
import { mountReveal } from './reveal.js';

// Still served by Google Fonts. To do: self-host them, so the site makes no requests to Google (GDPR).
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900'
  + '&display=swap';

/**
 * Fonts download while the visitor reads the raw page, so the build never waits on the network.
 * If they cannot load, the build still runs and the design falls back to system fonts.
 */
function loadFonts() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONTS_URL;
  const loaded = new Promise((resolve) => {
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', () => {
      console.warn('KodLab: web fonts unavailable, building with system fonts.');
      resolve();
    }, { once: true });
  });
  document.head.append(link);
  return loaded
    .then(() => Promise.all([
      document.fonts.load('900 1em Archivo', 'KodLab'),
      document.fonts.load('400 1em Archivo', 'Cześć ąęłńóśźż'),
    ]))
    .then(() => undefined, (error) => {
      console.warn('KodLab: font load failed, building with system fonts.', error);
    });
}

const fontsReady = loadFonts();

document.querySelector('.trigger').addEventListener('click', (event) => {
  // Let modified clicks (new tab, new window) behave like the plain link they are.
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  build(fontsReady);
});

document.querySelector('.unbuild').addEventListener('click', unbuild);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isBuilding()) skip();
});

addEventListener('resize', refit);
fontsReady.then(refit);
mountPeek(document.querySelector('.work'));
mountReveal('.work tbody tr, .lab li');
