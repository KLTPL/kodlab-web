# kodlab-web

The website of KodLab, at [kodlab.pl](https://kodlab.pl). Visitors land on unstyled HTML with a single link; clicking it builds the designed page in front of them.

Built with [Astro](https://astro.build) as a static site.

## Develop

Requires Node 22.23.4 or later and pnpm.

```sh
pnpm install
pnpm dev      # dev server
pnpm build    # static build to dist/
pnpm preview  # serve dist/
pnpm check    # type-check
```

Client sites and projects are listed in `src/data/`.

## Deploy

Cloudflare Pages builds every push to `main` with `pnpm build` and serves `dist/`.

## Licences

The Archivo and Fraunces fonts in `src/fonts/` are under the SIL Open Font License; see `src/fonts/OFL.txt` and
`src/fonts/OFL-Fraunces.txt`.
