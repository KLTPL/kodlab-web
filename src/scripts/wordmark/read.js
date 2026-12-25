// The hero's name as geometry: where each letter stands and how big the type is, in the name's own coordinates (x along
// the line from its left edge, y down from the tops of the capitals to the baseline). On phones the name stands on its
// side (src/styles/site-phone.css); `turned` says so.

import glyphs from './glyphs.json';

const LETTERS = 'KodLab';

/** Reads the built name as it stands on screen now. */
export function readWordmark() {
  const h1 = document.querySelector('.wordmark');
  const box = h1.getBoundingClientRect();
  const turned = box.height > box.width;
  const [width, height] = turned ? [box.height, box.width] : [box.width, box.height];
  const letters = [];
  const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let at = 0; at < node.data.length; at += 1) {
      if (!LETTERS.includes(node.data[at])) continue;
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      const rect = range.getBoundingClientRect();
      letters.push({ char: node.data[at], x: turned ? box.bottom - rect.bottom : rect.left - box.left });
    }
  }
  // The box is trimmed to the capitals (`text-box`), so its height is their height; where that is not supported, the
  // letters' widths give the size.
  const { upm, cap } = glyphs.archivo;
  const trimmed = CSS.supports('text-box', 'trim-both cap alphabetic');
  const advance = letters.reduce((sum, { char }) => sum + glyphs.archivo.letters[char].width, 0) / upm;
  const size = trimmed ? (height * upm) / cap : width / advance;
  return { h1, box, turned, width, height, letters, size, scale: size / upm, baseline: trimmed ? height : height * 0.8 };
}

/** The name's letters as Path2D, in font units with y up. */
export function letterPaths() {
  const paths = {};
  for (const char of new Set(LETTERS)) {
    const path = new Path2D();
    for (const contour of glyphs.archivo.letters[char].curves) {
      path.moveTo(contour[0][0], contour[0][1]);
      for (const segment of contour) {
        if (segment.length === 4) path.lineTo(segment[2], segment[3]);
        else path.quadraticCurveTo(segment[2], segment[3], segment[4], segment[5]);
      }
      path.closePath();
    }
    paths[char] = path;
  }
  return paths;
}
