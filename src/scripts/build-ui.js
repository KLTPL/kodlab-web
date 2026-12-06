// What the build tells screen readers: that it has started and when it is done. Sighted visitors just
// watch the page build; Esc skips it (main.js).

const live = document.createElement('p');
live.className = 'sr-only';
live.setAttribute('aria-live', 'polite');
document.body.append(live);

export function createBuildUi() {
  live.textContent = 'Buduję stronę.';

  return {
    done(message) {
      live.textContent = message;
    },
  };
}
