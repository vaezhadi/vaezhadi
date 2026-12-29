/* ------------------------------------------------------------------
 *  build-readme.mjs — generates README.md with dark/light <picture>
 *  cards matching tools/profile.config.json.
 *
 *  run:  node tools/build-readme.mjs
 * ------------------------------------------------------------------ */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(ROOT, 'tools/profile.config.json'), 'utf8'));

const pic = (base, alt, width = '100%') => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/${base}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/${base}-light.svg">
  <img alt="${alt}" src="./assets/${base}-dark.svg" width="${width}">
</picture>`;

const projectItem = (project) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="./assets/project-${project.id}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/project-${project.id}-light.svg"><img alt="${project.name} — ${project.badge}" src="./assets/project-${project.id}-dark.svg" width="49.2%"></picture>`;
  return project.url ? `<a href="${project.url}">${img}</a>` : img;
};

const stackImg = (group) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="./assets/stack-${group.id}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/stack-${group.id}-light.svg"><img alt="${group.title}" src="./assets/stack-${group.id}-dark.svg" width="49.2%"></picture>`;

const bioLines = cfg.identity.bio.map((line) => `<sub>${line}</sub>`).join('<br>\n');

const md = `<!-- Generated from tools/profile.config.json & tools/palette.json via tools/build-readme.mjs -->

<div align="center">

${pic('hero', `${cfg.identity.name} — ${cfg.identity.role}`)}

<br>

${bioLines}

<br><br>

${pic('now', 'Live daily schedule (Tehran time & Jalali date)')}

<br>

${cfg.projects.map(projectItem).join(' ')}

<br>

${stackImg(cfg.stack[0])} ${stackImg(cfg.stack[1])}

${stackImg(cfg.stack[2])} ${stackImg(cfg.stack[3])}

</div>
`;

writeFileSync(join(ROOT, 'README.md'), md, 'utf8');
console.log(`▸ README.md written (${(Buffer.byteLength(md) / 1024).toFixed(1)} KB)`);
