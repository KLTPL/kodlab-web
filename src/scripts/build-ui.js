// What the visitor sees besides the page while it builds: a caption that says, in plain words, what
// is happening, the skip control, and the screen-reader announcements.

const live = document.createElement('p');
live.className = 'sr-only';
live.setAttribute('aria-live', 'polite');
document.body.append(live);

export function createBuildUi(onSkip) {
  const caption = document.createElement('p');
  caption.className = 'build-caption';
  caption.setAttribute('aria-hidden', 'true');

  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'build-skip';
  skip.textContent = 'Pomiń animację';
  skip.addEventListener('click', onSkip);

  document.body.append(caption, skip);
  live.textContent = 'Buduję stronę.';

  return {
    /** Replaces the caption; the new line rolls in over the old one. */
    say(text) {
      const line = document.createElement('span');
      line.textContent = text;
      caption.replaceChildren(line);
    },
    done(message) {
      caption.remove();
      skip.remove();
      live.textContent = message;
    },
  };
}
