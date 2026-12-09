// The O mnie heading's last word. Once the page is built the heading reads "Strony robię od wczoraj."; when its last
// line is fully on screen, a red pen slashes the word out, as a teacher would, and the line corrects itself: the
// word takes the hit, sinking as the pen lands and staying down while it crosses, and is sent up out of the line the
// moment the pen lifts, as the next comes up into it. "lat." goes the same way, and the line lands on "podstawówki.",
// the one word that fills it, which the pen underlines; the underline stays. The wrong words stand in the middle of
// the line. The heading itself never changes, so screen readers always get the true sentence: the reel is a copy
// laid over its last line, which shows through again once the reel lands.
// Leaving through the bottom edge resets it. With reduced motion the heading simply stays as it is.
// The wrong endings, in the page's language, are the heading's `data-reel` (src/components/About.astro); each must be
// narrower than the last line, which the reel is sized to.
// Styles: src/styles/site-about-reel.css.

/** Time to read "od wczoraj." before the pen comes, and each later wrong word before it is crossed out. */
const READ = 1100;
const HOLD = 550;
/** The pen: a fast slash, easing out past the end of the word. */
const STRIKE = 280;
const PEN = 'cubic-bezier(0.2, 0, 0, 1)';
/** The word takes the hit: it sinks by a share of a line as the pen lands, quickly, and stays down until the pen
    lifts. */
const SINK = 150;
const DIP = 0.1;
const HIT_EASE = 'cubic-bezier(0.2, 0.8, 0.3, 1)';
/** Then the line moves up a word on a critically damped spring (no overshoot), 0.45 s response. */
const RESPONSE = 0.45;
/** The underline: once the last word has all but settled after the pen lifts, drawn a little slower than a strike. */
const MARK_AFTER = 380;
const UNDERLINE = 380;

/** A critically damped spring from 0 to 1 as a linear() easing, and the time it takes to settle. */
function spring(response) {
  const omega = (2 * Math.PI) / response;
  const seconds = 9.2 / omega; // within 0.1% of the target
  const steps = 40;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * seconds;
    return i === steps ? '1' : (1 - (1 + omega * t) * Math.exp(-omega * t)).toFixed(4);
  });
  const easing = CSS.supports('animation-timing-function', 'linear(0, 1)')
    ? `linear(${points.join(', ')})` : 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  return { easing, duration: seconds * 1000 };
}

const STEP = spring(RESPONSE);

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

function play(el, keyframes, options, signal) {
  const animation = el.animate(keyframes, { fill: 'forwards', ...options });
  signal.addEventListener('abort', () => animation.cancel(), { once: true });
  return animation.finished;
}

export function mountAboutReel(section) {
  const root = document.documentElement;
  const heading = section.querySelector('h2');
  const line = heading.lastElementChild;
  const words = JSON.parse(heading.dataset.reel);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const reel = document.createElement('div');
  reel.className = 'reel';
  reel.hidden = true;
  reel.setAttribute('aria-hidden', 'true');
  const track = document.createElement('div');
  track.className = 'reel-track';
  const strikes = [];
  for (const [index, word] of [...words, line.textContent].entries()) {
    const item = document.createElement('span');
    const text = document.createElement('span');
    text.className = 'reel-word';
    text.textContent = word;
    if (index < words.length) {
      const strike = document.createElement('i');
      strike.className = 'reel-strike';
      text.append(strike);
      strikes.push(strike);
    }
    item.append(text);
    track.append(item);
  }
  reel.append(track);
  // The pen's last stroke: it underlines the right answer, and the line keeps it.
  const mark = document.createElement('i');
  mark.className = 'reel-mark';
  mark.hidden = true;
  mark.setAttribute('aria-hidden', 'true');
  section.append(reel, mark);

  let state = 'off'; // off, armed, playing or done
  let controller = null;
  let pitch = 0;

  const textBox = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
  };
  /** An item's letters alone, without the boxes around them, whose height follows the pitch. */
  const letters = (item) => item.firstElementChild.firstChild;

  /** The y of a line's baseline, from an empty box set on it for a moment. */
  function baseline(node) {
    const marker = document.createElement('i');
    marker.style.cssText = 'display: inline-block; inline-size: 0; block-size: 0; vertical-align: baseline';
    node.append(marker);
    const y = marker.getBoundingClientRect().bottom;
    marker.remove();
    return y;
  }

  /** Half the type's x-height, where the pen crosses a word out. */
  function midX(size) {
    const context = document.createElement('canvas').getContext('2d');
    context.font = `900 ${size}px ${getComputedStyle(reel).fontFamily}`;
    return context.measureText('x').actualBoundingBoxAscent / 2;
  }

  /**
   * Lays the reel over the line at its fitted size: its last word must cover the line exactly. text-fit grows the
   * line's type but neither its computed font size nor its letter spacing, which stays at its unfitted value. So the
   * reel takes that spacing as it is and solves its size from two widths (width grows linearly with the size), and
   * takes its place from the baselines.
   */
  function measure() {
    if (state === 'off') return;
    const text = textBox(line);
    const box = section.getBoundingClientRect();
    const style = getComputedStyle(line);
    const base = parseFloat(style.fontSize);
    reel.style.letterSpacing = style.letterSpacing;
    const widthAt = (size) => {
      reel.style.fontSize = `${size}px`;
      return textBox(letters(track.lastElementChild)).width;
    };
    const atBase = widthAt(base);
    const perPx = (widthAt(2 * base) - atBase) / base;
    const size = base + (text.width - atBase) / perPx;
    reel.style.fontSize = `${size}px`;
    pitch = textBox(letters(track.firstElementChild)).height;
    reel.style.setProperty('--pitch', `${pitch}px`);
    Object.assign(reel.style, {
      left: `${text.left - box.left}px`,
      top: '0px',
      width: `${text.width}px`,
      height: `${pitch}px`,
    });
    const first = track.firstElementChild;
    const lineBaseline = baseline(line);
    reel.style.top = `${lineBaseline - baseline(first)}px`;
    Object.assign(mark.style, {
      fontSize: `${size}px`,
      left: `${text.left - box.left}px`,
      top: `${lineBaseline - box.top}px`,
      width: `${text.width}px`,
    });
    // The strike's centre, from the top of its word's box.
    const word = first.firstElementChild.getBoundingClientRect();
    reel.style.setProperty('--strike-y', `${baseline(first) - word.top - midX(size)}px`);
  }

  function set(next) {
    controller?.abort(new DOMException('Reel reset', 'AbortError'));
    controller = null;
    for (const item of track.children) item.style.visibility = '';
    state = next;
    section.classList.toggle('has-reel', next === 'armed' || next === 'playing');
    section.classList.toggle('has-mark', next === 'done');
    if (next === 'armed') measure();
  }

  const arm = () => set(reduce.matches || !root.classList.contains('is-built') ? 'off' : 'armed');

  /** The crossed word `index` takes the hit, stays down while the pen crosses it, and leaves the line. */
  function send(index, signal) {
    const from = `0 ${-index * pitch}px`;
    const low = `0 ${(DIP - index) * pitch}px`;
    const to = `0 ${-(index + 1) * pitch}px`;
    const duration = STRIKE + STEP.duration;
    return play(track, [
      { translate: from, easing: HIT_EASE },
      { translate: low, offset: SINK / duration },
      { translate: low, offset: STRIKE / duration, easing: STEP.easing },
      { translate: to },
    ], { duration }, signal);
  }

  /** The underline under the right answer, `delay` ms from now: drawn like the strikes, then kept. */
  async function underline(delay, signal) {
    await wait(delay, signal);
    section.classList.add('has-mark');
    await play(mark, [{ scale: '0 1' }, { scale: '1 1' }], { duration: UNDERLINE, easing: PEN }, signal);
  }

  async function story(signal) {
    await wait(READ, signal);
    // The pen and the hit together: the line only moves up once the pen has lifted. As the last word settles, the
    // pen underlines it.
    for (const [index, strike] of strikes.entries()) {
      if (index > 0) await wait(HOLD, signal);
      const last = index === strikes.length - 1;
      await Promise.all([
        play(strike, [{ scale: '0 1' }, { scale: '1 1' }], { duration: STRIKE, easing: PEN }, signal),
        send(index, signal),
        last && underline(STRIKE + MARK_AFTER, signal),
      ]);
      // Gone for good: the next word's sink would otherwise bring its descenders back into the line.
      track.children[index].style.visibility = 'hidden';
    }
  }

  function start() {
    state = 'playing';
    controller = new AbortController();
    const { signal } = controller;
    story(signal).then(() => set('done'), (error) => {
      // Cancelled by a reset, which owns the reel now.
      if (error.name !== 'AbortError') throw error;
    });
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (state === 'armed' && entry.intersectionRatio >= 1) start();
    if (!entry.isIntersecting && entry.boundingClientRect.top >= entry.rootBounds.bottom) arm();
  }, { threshold: [0, 1], rootMargin: '0px 0px -1px 0px' });

  new ResizeObserver(() => {
    if (state === 'playing') set('done');
    else measure();
  }).observe(line);

  reduce.addEventListener('change', arm);
  document.addEventListener('kodlab:built', () => {
    arm();
    observer.disconnect();
    observer.observe(line);
  });
  document.addEventListener('kodlab:raw', () => set('off'));
}
