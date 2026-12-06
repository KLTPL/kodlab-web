// The client list where nothing hovers (touch screens) and on phones: tapping a row opens the site's screenshot under
// it, in the frame of the desktop preview (peek.js), and the site scrolls slowly by inside it. Tapping it again, or
// another row, closes it; a link in a row still goes where it points. Decorative like the desktop preview: the row
// already says what the frame shows, so the frame is hidden from screen readers. With reduced motion it opens at once
// and stays still. Each row gets its frame in a cell of its own, hidden until the tap list shows it.
// Styles: site-work.css, placed on phones by site-phone.css.

import { layerFor, loadShot, setBrowseTime } from './peek.js';

const TAP = '(hover: none), (width < 36rem)';

function element(tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

export function mountWorkTap(table) {
  const root = document.documentElement;
  const tap = matchMedia(TAP);
  const shots = new Map(); // row -> its layer, and whether its screenshot is loading
  let open = null;

  for (const row of table.tBodies[0].rows) {
    const layer = layerFor(row);
    const frame = element('div', 'row-shot-frame');
    const inner = element('div', 'row-shot-inner');
    const cell = element('td', 'row-shot');
    cell.hidden = true;
    cell.setAttribute('aria-hidden', 'true');
    frame.append(layer);
    inner.append(frame);
    cell.append(inner);
    row.append(cell);
    shots.set(row, { layer, loading: false });
  }

  function close() {
    if (!open) return;
    open.classList.remove('is-open');
    shots.get(open).layer.removeAttribute('data-active');
    open = null;
  }

  function show(row) {
    const shot = shots.get(row);
    if (!shot.loading) {
      shot.loading = true;
      loadShot(row, shot.layer);
      shot.layer.querySelector('img')?.addEventListener('load', () => setBrowseTime(shot.layer), { once: true });
    }
    setBrowseTime(shot.layer);
    shot.layer.setAttribute('data-active', '');
    row.classList.add('is-open');
    open = row;
  }

  table.tBodies[0].addEventListener('click', (event) => {
    if (!tap.matches || !root.classList.contains('is-built') || event.target.closest('a')) return;
    const row = event.target.closest('tr');
    if (!row) return;
    const again = row === open;
    close();
    if (!again) show(row);
  });

  tap.addEventListener('change', close);
  document.addEventListener('kodlab:raw', close);
}
