// The built-state variants of the prototype. Each one is a stylesheet keyed on html[data-variant].

export const VARIANTS = {
  a: { key: 'a', name: 'Dokument' },
  b: { key: 'b', name: 'Indeks' },
  c: { key: 'c', name: 'Plakat' },
  d: { key: 'd', name: 'A+C' },
};

export function variantFromUrl() {
  const key = new URLSearchParams(location.search).get('variant') ?? '';
  return Object.hasOwn(VARIANTS, key) ? key : 'd';
}
