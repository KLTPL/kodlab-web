// Fallback for CSS `text-fit` (Chrome 150+): grows single-line display type to its container's width.
// Elements opt in from CSS with `--fit: line` (the element is one line) or `--fit: spans`
// (each child span is its own line). ?fit=js forces the fallback for testing.

const NATIVE = CSS.supports('text-fit', 'grow per-line-all 100%')
  && new URLSearchParams(location.search).get('fit') !== 'js';
const MAX_SCALE = 20;

function textWidth(node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect().width;
}

export function refit() {
  if (NATIVE) return;
  const candidates = [...document.querySelectorAll('.wordmark, .email, h2')];
  // Unscale first, so every measurement below starts from the CSS base size.
  for (const node of candidates) {
    node.style.removeProperty('font-size');
    for (const child of node.querySelectorAll('span')) child.style.removeProperty('font-size');
  }
  // Text is measured on screen, so a line turned on its side (the phone hero) is stood back up while it is.
  const turned = candidates.filter((node) => getComputedStyle(node).rotate !== 'none');
  for (const node of turned) node.style.rotate = 'none';
  // All reads, then all writes.
  const plan = candidates.flatMap((node) => {
    const mode = getComputedStyle(node).getPropertyValue('--fit').trim();
    // A line per span, also inside a link (the phone address).
    const lines = mode === 'spans' ? [...node.querySelectorAll('span')] : mode === 'line' ? [node] : [];
    const style = getComputedStyle(node);
    const room = node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return lines.map((line) => {
      const base = parseFloat(getComputedStyle(line).fontSize);
      return { line, size: base * Math.min(MAX_SCALE, room / textWidth(line)) };
    });
  });
  for (const node of turned) node.style.removeProperty('rotate');
  for (const { line, size } of plan) line.style.fontSize = `${size}px`;
}
