// Entry point. The page arrives as plain HTML; nothing here changes how it looks until the
// visitor clicks the one link on it.

import { build, isBuilding, skip, unbuild } from './build.js';
import { refit } from './fit.js';
import { mountPeek } from './peek.js';
import { mountWorkTap } from './work-tap.js';
import { mountReveal } from './reveal.js';
import { mountSlides } from './slides.js';
import { mountOfferArt } from './offer-art.js';
import { mountLab } from './lab.js';
import { mountAboutReel } from './about-reel.js';
import { mountLedeType } from './lede-type.js';
import { mountScreenHeight } from './screen-height.js';

/**
 * Fonts download while the visitor reads the raw page, so the build never waits on the network.
 * The @font-face rules live in src/styles/fonts.css. If the files cannot load, the build still
 * runs and the design falls back to system fonts.
 */
function loadFonts() {
  return Promise.all([
    document.fonts.load('900 1em Archivo', 'KodLab'),
    document.fonts.load('400 1em Archivo', 'Cześć ąęłńóśźż'),
  ]).then(() => undefined, (error) => {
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

mountScreenHeight();
addEventListener('resize', refit);
fontsReady.then(refit);
mountPeek(document.querySelector('.work'));
mountWorkTap(document.querySelector('.work'));
mountReveal('.work tbody tr, .lab li');
mountSlides();
mountOfferArt(document.querySelector('.offer-art'));
mountLab(document.querySelector('.lab'));
mountAboutReel(document.querySelector('#o-mnie'));
mountLedeType(document.querySelector('.lede'));
