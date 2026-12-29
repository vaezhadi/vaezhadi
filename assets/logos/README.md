# Project Logos

Place your project logos in this folder using these exact base names:

- `kibo.svg` or `kibo.png` (also supports `.webp` / `.jpg`)
- `flow.svg` or `flow.png` (also supports `.webp` / `.jpg`)

Square logos with a transparent background (~256×256) look sharpest inside the `56×56` rounded box.

Whenever you push a logo here, the GitHub Action automatically runs `tools/build-assets.mjs` and embeds the logo directly inside `assets/project-kibo-*.svg` and `assets/project-flow-*.svg` as a data URI so GitHub's image proxy renders it cleanly.

Until a file is added, a minimal typographic fallback (`K` / `F`) is rendered in the box.
