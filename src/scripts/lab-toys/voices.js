// The voices of the painting's things (painting.js), synthesised: no files. Nothing is heard until the visitor has
// pressed the painting; `unlock` is called on that press.

let context = null;
let out = null;

export function unlock() {
  if (!context) {
    context = new AudioContext();
    out = context.createGain();
    out.gain.value = 0.6;
    out.connect(context.destination);
  }
  return context.resume();
}

/** Whether a sound asked for now would be heard at once: not before the visitor's first press, or it would come late. */
export const isAudible = () => context?.state === 'running';

/** One tone that rises over `attack` and dies away over `decay` seconds, `at` seconds from now. */
function tone(frequency, { to = frequency, type = 'sine', gain = 0.2, attack = 0.003, decay = 0.2, at = 0 } = {}) {
  if (!context) return;
  const start = context.currentTime + at;
  const end = start + attack + decay + 0.05;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  const source = context.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(frequency, start);
  source.frequency.exponentialRampToValueAtTime(to, end);
  source.connect(envelope).connect(out);
  source.start(start);
  source.stop(end);
}

/** The tree. */
export function wood(frequency) {
  tone(frequency, { gain: 0.28, decay: 0.32 });
  tone(frequency * 3.9, { gain: 0.1, decay: 0.09 });
}

/** The sun. */
export function bell(frequency) {
  for (const [ratio, share, decay] of [[1, 1, 1.5], [2.01, 0.5, 1.1], [2.99, 0.28, 0.7], [4.2, 0.16, 0.4]]) {
    tone(frequency * ratio, { gain: 0.15 * share, decay });
  }
}

/** The birds. */
export function chirp() {
  for (const at of [0, 0.11, 0.3]) tone(2300, { to: 3300, gain: 0.06, attack: 0.012, decay: 0.06, at });
}

/** The ground. */
export function hum(frequency) {
  tone(frequency, { type: 'triangle', gain: 0.2, attack: 0.05, decay: 0.6 });
}
