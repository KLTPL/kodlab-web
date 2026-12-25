// Entry point. The page arrives as plain HTML; nothing here changes how it looks until the
// visitor clicks the one link on it, or comes back to a page they built earlier in this tab.

import { build, isBuilding, restore, skip } from './build.js';
import { refit } from './fit.js';
import { mountPeek } from './peek.js';
import { mountWorkTap } from './work-tap.js';
import { mountReveal } from './reveal.js';
import { mountSlides } from './slides.js';
import { mountOfferArt } from './offer-art.js';
import { mountOfferPencil } from './offer-pencil.js';
import { mountLab } from './lab.js';
import { mountLabSwipe } from './lab-swipe.js';
import { mountAboutReel } from './about-reel.js';
import { mountAboutPlane } from './about-plane.js';
import { mountContact } from './contact.js';
import { mountLedeType } from './lede-type.js';
import { mountScreenHeight } from './screen-height.js';
import { mountPullRefresh } from './pull-refresh.js';
import { remembered } from './remember.js';
import { mountPlace } from './place.js';
import { mountJump } from './jump.js';
import { mountWall } from './wall.js';
import { mountPeel } from './peel.js';
import { mountUndo } from './undo.js';
import { mountBarColor } from './bar-color.js';
import { touch } from './motion/live.js';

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
  // The form only takes over without JavaScript.
  event.preventDefault();
  build(fontsReady);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isBuilding()) skip();
});

mountScreenHeight();
mountPlace();
mountPullRefresh();
addEventListener('resize', refit);
fontsReady.then(refit);
mountPeek(document.querySelector('.work'));
mountWorkTap(document.querySelector('.work'));
mountReveal('.work tbody tr, .lab li');
mountSlides();
mountJump();
mountWall(document.querySelector('.nav'));
mountPeel();
mountUndo();
mountOfferArt(document.querySelector('.offer-art'));
mountOfferPencil(document.querySelector('#oferta'));
mountLab(document.querySelector('.lab'));
mountLabSwipe(document.querySelector('.lab'));
const about = document.querySelector('#o-mnie');
mountAboutPlane(about, mountAboutReel(about));
mountContact(document.querySelector('#kontakt'));
mountLedeType(document.querySelector('.lede'));
mountBarColor();

// The name's wet ink comes with the first pointer over the hero. On a touch screen the name lands wet, and a finger is there
// without a warning: it comes while the page is built.
const intro = document.querySelector('.intro');
let ink = null;
const wetInk = () => { ink ??= import('./wordmark/ink.js').then(({ default: mountInk }) => mountInk(intro)); };
if (touch.matches) for (const type of ['building', 'built']) document.addEventListener(`kodlab:${type}`, wetInk);
else intro.addEventListener('pointermove', wetInk, { once: true, passive: true });

// Last, so every module above hears the page come back built.
if (remembered()) restore(fontsReady);
