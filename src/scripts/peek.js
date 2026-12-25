// The work-list preview: a framed screenshot of the hovered client site floats just above the
// pointer. It follows on a critically damped spring (damping 1, response 0.3 s: it trails a little
// and never overshoots) and leans into horizontal motion around the pointer. Keyboard focus on a
// row's link opens it over that row. Decorative: the row already says everything the card shows,
// so the card is aria-hidden. Styles: src/styles/site-work.css. Unless the visitor asked for less
// motion, the card is made of paper, which bends a little as it travels: paper.js draws it.

const RESPONSE = 0.3;
const OMEGA = (2 * Math.PI) / RESPONSE;
const LEAN_PER_SPEED = 0.006; // degrees per px/s
const MAX_LEAN = 7;
const GAP = 20; // px between the pointer and the card's bottom edge (1.25rem in the CSS)
const EDGE = 12; // px kept clear of the viewport's edges
const BROWSE_SPEED = 70; // px/s the screenshot scrolls inside the card
const SCROLL_QUIET_MS = 200; // the page must be still this long before a hover can open the card

/** One exact step of a critically damped spring: stable for any frame time. */
function step(axis, target, dt) {
  const offset = axis.x - target;
  const slope = axis.v + OMEGA * offset;
  const decay = Math.exp(-OMEGA * dt);
  axis.x = target + (offset + slope * dt) * decay;
  axis.v = (slope - OMEGA * (offset + slope * dt)) * decay;
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** A row's site: its screen, still empty, over the site's address and status. The phone list uses it too. */
export function layerFor(row) {
  const layer = element('div', 'peek-layer');
  const screen = element('div', 'peek-screen');
  if (!row.dataset.shot) screen.append(element('p', 'peek-missing', row.closest('.work').dataset.noShot));
  // A row's cells: year, name, scope, the site's address and its status.
  const [site, status] = [row.cells[3], row.cells[4]].map((cell) => cell.textContent);
  const caption = element('p', 'peek-caption');
  caption.append(element('span', '', site), element('span', '', status));
  layer.append(screen, caption);
  return layer;
}

/** Loads a row's screenshot into its layer, once. `alt` is for a layer that screen readers can reach. */
export function loadShot(row, layer, alt = '') {
  if (!row.dataset.shot || layer.querySelector('img')) return;
  const image = new Image();
  image.alt = alt;
  image.addEventListener('load', () => setBrowseTime(layer), { once: true });
  image.decoding = 'async';
  image.src = row.dataset.shot;
  layer.querySelector('.peek-screen').append(image);
}

/** How long a layer's screenshot takes to scroll by at a steady reading speed. */
export function setBrowseTime(layer) {
  const image = layer.querySelector('img');
  if (!image?.naturalWidth) return;
  const screen = image.parentElement;
  const travel = screen.clientWidth * (image.naturalHeight / image.naturalWidth) - screen.clientHeight;
  layer.style.setProperty('--browse', `${clamp(travel / BROWSE_SPEED, 1.5, 30).toFixed(2)}s`);
}

export function mountPeek(table) {
  const root = document.documentElement;
  const rows = [...table.tBodies[0].rows];
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const peek = element('div', 'peek');
  peek.setAttribute('aria-hidden', 'true');
  const card = element('div', 'peek-card');
  const stack = element('div', 'peek-stack');
  const layers = rows.map(layerFor);
  stack.append(...layers);
  card.append(stack);
  peek.append(card);
  document.body.append(peek);

  // Screenshots load once the list is near the screen, not with the page; where nothing hovers, only when one is shown.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    if (!pointer.matches) return;
    rows.forEach((row, index) => loadShot(row, layers[index]));
    import('./paper.js').then(({ default: makePaper }) => { paper = makePaper({ peek, card, layers, hand: { x, y } }); });
  }, { rootMargin: '100% 0px' });
  near.observe(table);

  let paper = null;
  const x = { x: 0, v: 0 };
  const y = { x: 0, v: 0 };
  const target = { x: 0, y: 0 };
  let current = -1;
  let frame = 0;
  let last = 0;

  const usable = () => root.classList.contains('is-built');

  function render() {
    const lean = calm.matches ? 0 : clamp(-x.v * LEAN_PER_SPEED, -MAX_LEAN, MAX_LEAN);
    peek.style.translate = `${x.x.toFixed(2)}px ${y.x.toFixed(2)}px`;
    card.style.rotate = `${lean.toFixed(2)}deg`;
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (calm.matches) {
      Object.assign(x, { x: target.x, v: 0 });
      Object.assign(y, { x: target.y, v: 0 });
    } else {
      step(x, target.x, dt);
      step(y, target.y, dt);
    }
    const resting = Math.abs(x.x - target.x) < 0.1 && Math.abs(y.x - target.y) < 0.1
      && Math.abs(x.v) < 1 && Math.abs(y.v) < 1;
    if (resting) {
      Object.assign(x, { x: target.x, v: 0 });
      Object.assign(y, { x: target.y, v: 0 });
    }
    render();
    frame = resting ? 0 : requestAnimationFrame(tick);
  }

  /** Points the card at a spot, kept whole inside the viewport. */
  function aim(clientX, clientY, snap) {
    const halfWidth = card.offsetWidth / 2;
    target.x = clamp(clientX, halfWidth + EDGE, innerWidth - halfWidth - EDGE);
    target.y = Math.max(clientY, card.offsetHeight + GAP + EDGE);
    if (snap) {
      Object.assign(x, { x: target.x, v: 0 });
      Object.assign(y, { x: target.y, v: 0 });
      render();
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function show(index) {
    if (index === current) return;
    layers[current]?.removeAttribute('data-active');
    loadShot(rows[index], layers[index]);
    setBrowseTime(layers[index]);
    layers[index].setAttribute('data-active', '');
    current = index;
    if (peek.classList.contains('is-paper')) paper.show(index);
  }

  function open(row, clientX, clientY) {
    if (!usable()) return;
    const opening = !peek.hasAttribute('data-open');
    if (opening) peek.classList.toggle('is-paper', Boolean(paper) && !calm.matches);
    show(rows.indexOf(row));
    // A fresh card appears at the pointer and grows from it, instead of flying in from its last spot.
    aim(clientX, clientY, opening);
    peek.toggleAttribute('data-open', true);
    if (opening && peek.classList.contains('is-paper')) paper.open();
  }

  function close() {
    peek.removeAttribute('data-open');
    layers[current]?.removeAttribute('data-active');
    current = -1;
    paper?.close();
  }

  // Scrolling slides rows under a resting pointer, and the browser reports that as hovering.
  // Only a hand on the mouse should open the card: scrolling closes it, and it stays shut until
  // the pointer itself moves while the page is still.
  let lastScroll = 0;
  let lastPointer = { x: NaN, y: NaN };
  addEventListener('scroll', () => {
    lastScroll = performance.now();
    if (peek.hasAttribute('data-open')) close();
  }, { passive: true });
  const handMoved = (event) => (event.clientX !== lastPointer.x || event.clientY !== lastPointer.y)
    && performance.now() - lastScroll > SCROLL_QUIET_MS;
  // Runs after the list's own handlers (it listens on the document), so they compare against the
  // previous position.
  document.addEventListener('pointermove', (event) => {
    lastPointer = { x: event.clientX, y: event.clientY };
  }, { passive: true });

  const body = table.tBodies[0];
  body.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || !pointer.matches || !handMoved(event)) return;
    const row = event.target.closest('tr');
    if (row) open(row, event.clientX, event.clientY);
  });
  body.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !pointer.matches) return;
    if (peek.hasAttribute('data-open')) aim(event.clientX, event.clientY, false);
    else if (handMoved(event)) open(event.target.closest('tr'), event.clientX, event.clientY);
  });
  body.addEventListener('pointerleave', close);

  body.addEventListener('focusin', (event) => {
    // The tap list's button opens the screenshot under its row instead (work-tap.js).
    if (!event.target.matches('a:focus-visible')) return;
    const box = event.target.getBoundingClientRect();
    open(event.target.closest('tr'), box.left + box.width / 2, box.top);
  });
  body.addEventListener('focusout', close);

  document.addEventListener('kodlab:raw', close);
}
