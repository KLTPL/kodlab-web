// Remembers, for this tab only, that the visitor has built the page and where the view was: a reload or a way back
// then opens it built, on the same slide, instead of asking for the build again. sessionStorage ends with the tab
// and never leaves the browser, so the footer's "Bez ciasteczek i śledzenia" stays true. The <head> of
// src/layouts/Base.astro reads the same key, to hide the raw page until the design is back on.

const BUILT = 'kodlab:built';
const PLACE = 'kodlab:place';

/** The tab's storage, or null where the browser blocks it (set to block all cookies): the page then builds every time. */
function storage() {
  try {
    return sessionStorage;
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
    return null;
  }
}

export const remembered = () => storage()?.getItem(BUILT) === '1';
export const remember = () => storage()?.setItem(BUILT, '1');

export function forget() {
  storage()?.removeItem(BUILT);
  storage()?.removeItem(PLACE);
}

/** @param {{ part: number, offset: number }} place */
export const rememberPlace = (place) => storage()?.setItem(PLACE, JSON.stringify(place));

/** @returns {{ part: number, offset: number } | null} */
export const rememberedPlace = () => JSON.parse(storage()?.getItem(PLACE) ?? 'null');
