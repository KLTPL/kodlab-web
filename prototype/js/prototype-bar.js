// PROTOTYPE ONLY: a floating switcher between the built-state variants. Shown on local hosts only,
// after the page has been built. ← and → also switch.

import { VARIANTS } from './variants.js';

const LOCAL = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);

function button(text, label) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  node.setAttribute('aria-label', label);
  return node;
}

export function mountPrototypeBar({ onChange }) {
  if (!LOCAL) return;
  const root = document.documentElement;
  const keys = Object.keys(VARIANTS);

  const bar = document.createElement('div');
  bar.className = 'proto-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Prototyp: wariant wyglądu');
  bar.hidden = true;
  const previous = button('‹', 'Poprzedni wariant');
  const label = document.createElement('output');
  const next = button('›', 'Następny wariant');
  const restart = button('Od nowa', 'Wczytaj surowy HTML i zbuduj ponownie');
  bar.append(previous, label, next, restart);
  document.body.append(bar);

  const render = () => {
    const variant = VARIANTS[root.dataset.variant];
    label.textContent = `${variant.key.toUpperCase()} ${variant.name}`;
  };

  const go = (step) => {
    const index = keys.indexOf(root.dataset.variant);
    const key = keys[(index + step + keys.length) % keys.length];
    root.dataset.variant = key;
    const url = new URL(location.href);
    url.searchParams.set('variant', key);
    history.replaceState(null, '', url);
    render();
    onChange();
  };

  previous.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  restart.addEventListener('click', () => location.reload());
  document.addEventListener('keydown', (event) => {
    if (bar.hidden || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft') go(-1);
    if (event.key === 'ArrowRight') go(1);
  });
  document.addEventListener('kodlab:built', () => { bar.hidden = false; });
  document.addEventListener('kodlab:raw', () => { bar.hidden = true; });
  render();
}
