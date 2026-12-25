// The button that is the plane to a pointer and to the keyboard. It goes where the plane goes.

import { add } from '../motion/live.js';

/** Its size, in the plane's widths. */
const [WIDE, TALL] = [1.5, 0.9];

/** `name` says what it does. `changed()` is called whenever a pointer or the keyboard comes to it or leaves it. */
export function makeGrip(signal, section, name, changed) {
  const grip = add(signal, section, 'button', 'plane-grip');
  grip.type = 'button';
  grip.hidden = true;
  grip.removeAttribute('aria-hidden');
  grip.setAttribute('aria-label', name);
  let unit = 0;
  let mouse = false;

  for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur']) {
    grip.addEventListener(type, ({ pointerType }) => {
      if (type === 'pointerenter') mouse = pointerType === 'mouse';
      changed();
    }, { signal });
  }

  return {
    grip,
    /** Whether it is under a mouse, or found with the keyboard. */
    invited: () => (mouse && grip.matches(':hover')) || grip.matches(':focus-visible'),
    /** Makes it the size of a plane `wide` px wide. */
    fit(wide) {
      unit = wide;
      Object.assign(grip.style, { width: `${unit * WIDE}px`, height: `${unit * TALL}px` });
    },
    /** Puts its middle at (x, y). */
    put({ x, y }) {
      grip.style.translate = `${x - (unit * WIDE) / 2}px ${y - (unit * TALL) / 2}px`;
    },
  };
}
