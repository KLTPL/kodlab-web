// What the build tells screen readers: that it has started and when it is done. Sighted visitors just
// watch the page build; Esc skips it (main.js). The words, in the page's language, are on the trigger's form
// (src/components/Intro.astro).

const live = document.createElement('p');
live.className = 'sr-only';
live.setAttribute('aria-live', 'polite');
document.body.append(live);
const { building, built } = document.querySelector('.trigger-row').dataset;

export function createBuildUi() {
  live.textContent = building;

  return {
    done() {
      live.textContent = built;
    },
  };
}
