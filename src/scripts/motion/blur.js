// The motion blur of the brushstroke: the build's (stroke.js) and every jump's after it (jump.js). The page moves up and
// down, so only that way does it smear, in proportion to its speed.

const NS = 'http://www.w3.org/2000/svg';
/**
 * Blur (px of standard deviation) per px/ms of speed: about the smear of a camera shutter open for 10 ms, a little over
 * half a 60 Hz frame, so the motion reads as speed and not as a smudge.
 */
const PER_SPEED = 3;
/**
 * Safari, which every browser on an iPhone is underneath, draws SVG filters on the processor (WebKit bug 263848): with one
 * over all the slides the page stutters. There it goes by sharp.
 */
const TOO_SLOW = navigator.vendor.startsWith('Apple');
let count = 0;

const onScreen = (node) => {
  const { top, bottom } = node.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

/**
 * A vertical Gaussian blur over `node`, which `update` sets from the node's speed in px/ms and puts on while the node is
 * on screen. `most` is the ceiling it eases into at top speed, so it never sits flat on it. One blur over all the slides,
 * not one per slide, lets neighbouring slides smear into each other with no seam between.
 */
export function createBlur(node, most = 24) {
  if (TOO_SLOW) return { update() {}, remove() {} };
  const id = `motion-blur-${count += 1}`;
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('motion-blur');
  svg.setAttribute('aria-hidden', 'true');
  const filter = document.createElementNS(NS, 'filter');
  filter.id = id;
  filter.setAttribute('x', '0');
  filter.setAttribute('width', '1');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  const gauss = document.createElementNS(NS, 'feGaussianBlur');
  filter.append(gauss);
  svg.append(filter);
  document.body.append(svg);
  let last = -1;
  let height = 0;
  let on = false;
  return {
    update(speed) {
      const deviation = Math.round(most * Math.tanh((Math.abs(speed) * PER_SPEED) / most) * 2) / 2;
      if (deviation !== last) gauss.setAttribute('stdDeviation', `0 ${deviation}`);
      last = deviation;
      const next = deviation >= 0.5 && onScreen(node);
      if (next && node.offsetHeight !== height) {
        // The region reaches three deviations of the strongest blur past the node's top and bottom, so the smear is
        // never cut off. The hero grows during the build, so this follows its height.
        height = node.offsetHeight;
        const margin = (3 * most) / height;
        filter.setAttribute('y', String(-margin));
        filter.setAttribute('height', String(1 + 2 * margin));
      }
      if (next !== on) {
        if (next) node.style.filter = `url(#${id})`;
        else node.style.removeProperty('filter');
        on = next;
      }
    },
    remove() {
      node.style.removeProperty('filter');
      svg.remove();
    },
  };
}
