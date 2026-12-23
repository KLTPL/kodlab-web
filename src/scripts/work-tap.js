// The client list where nothing hovers (touch screens) and on phones: tapping a row opens the site's screenshot under
// it, in the frame of the desktop preview (peek.js), and the site scrolls slowly by inside it. Tapping it again, or
// another row, closes it; a link in a row still goes where it points. The plus that marks a row is a button, so a
// keyboard or a screen reader opens it too; its click reaches the row like any other. With reduced motion the
// screenshot opens at once and stays still. The button and the frame each get a cell, hidden until the tap list shows
// it. Styles: site-work-tap.css, placed on phones by site-phone.css.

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
  const shots = new Map(); // row -> its layer, its button and the button's name
  let open = null;

  for (const row of table.tBodies[0].rows) {
    const layer = layerFor(row);
    const frame = element('div', 'row-shot-frame');
    const inner = element('div', 'row-shot-inner');
    const cell = element('td', 'row-shot');
    cell.hidden = true;
    const button = element('button', 'row-toggle');
    const name = `${table.dataset.preview}: ${row.cells[1].textContent}`;
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-expanded', 'false');
    const mark = element('td', 'row-mark');
    mark.hidden = true;
    mark.append(button);
    frame.append(layer);
    inner.append(frame);
    cell.append(inner);
    row.append(mark, cell);
    shots.set(row, { layer, button, name });
  }

  function close() {
    if (!open) return;
    open.classList.remove('is-open');
    const { layer, button } = shots.get(open);
    layer.removeAttribute('data-active');
    button.setAttribute('aria-expanded', 'false');
    open = null;
  }

  function show(row) {
    const { layer, button, name } = shots.get(row);
    loadShot(row, layer, name);
    setBrowseTime(layer);
    layer.setAttribute('data-active', '');
    button.setAttribute('aria-expanded', 'true');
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
