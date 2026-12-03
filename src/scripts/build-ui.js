// The skip control and the screen-reader announcements shown while the page builds.

const live = document.createElement('p');
live.className = 'sr-only';
live.setAttribute('aria-live', 'polite');
document.body.append(live);

export function createBuildUi(onSkip) {
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'build-skip';
  skip.textContent = 'Pomiń animację';
  skip.addEventListener('click', onSkip);

  document.body.append(skip);
  live.textContent = 'Buduję stronę.';

  return {
    done(message) {
      skip.remove();
      live.textContent = message;
    },
  };
}
