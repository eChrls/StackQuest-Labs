// Draws docs/assets/labs.svg, the map of the README, from launcher/catalog.yaml.
// Usage, after "npm ci" in launcher/: node tools/readme/labs-map.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const root = new URL('../../', import.meta.url);
const { parse } = createRequire(new URL('launcher/package.json', root))('yaml');
const { labs } = parse(await readFile(new URL('launcher/catalog.yaml', root), 'utf8'));

const LEVELS = [['easy', 'Easy', '#6fdc9f'], ['intermediate', 'Intermediate', '#8cc8ff'], ['advanced', 'Advanced', '#ffc64d'], ['sql', 'SQL', '#d3b5ff']];
const WIDTH = 960; const LEFT = 40; const TILES = 400; const ROW = 44; const TILE = 32; const GAP = 5; const TOP = 118;
const perRow = Math.floor((WIDTH - LEFT - TILES + GAP) / (TILE + GAP));
const safe = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** T1 or E1 as they are; the long names of lab 09 by their first letter. */
const short = (id) => (id.length <= 3 ? id : id[0].toUpperCase());

let y = TOP;
const rows = labs.map((lab, i) => {
  const list = LEVELS.flatMap(([level, , color]) => lab.exercises.filter((e) => e.level === level).map((e) => ({ ...e, color })));
  const lines = Math.ceil(list.length / perRow);
  const height = ROW + (lines - 1) * (TILE + GAP);
  const tiles = list.map((e, n) => {
    const x = TILES + (n % perRow) * (TILE + GAP);
    const top = y + 6 + Math.floor(n / perRow) * (TILE + GAP);
    return `<rect x="${x}" y="${top}" width="${TILE}" height="${TILE}" rx="6" fill="${e.color}"/><text class="id" x="${x + TILE / 2}" y="${top + 21}">${safe(short(e.id))}</text>`;
  }).join('');
  const row = `${i ? `<path d="M${LEFT} ${y}H${WIDTH - LEFT}" stroke="#2b3b5c"/>` : ''}<text class="n" x="${LEFT}" y="${y + 28}">${safe(lab.id.replace('lab-', ''))}</text><text class="lab" x="${LEFT + 40}" y="${y + 28}">${safe(lab.title)}</text>${tiles}`;
  y += height;
  return row;
});
const total = labs.reduce((n, l) => n + l.exercises.length, 0);
let x = LEFT;
const legend = LEVELS.filter(([level]) => labs.some((l) => l.exercises.some((e) => e.level === level))).map(([, name, color]) => {
  const item = `<rect x="${x}" y="78" width="14" height="14" rx="3" fill="${color}"/><text class="key" x="${x + 21}" y="90">${name}</text>`;
  x += 48 + name.length * 8.5;
  return item;
}).join('');
const height = y + 24;
await writeFile(new URL('docs/assets/labs.svg', root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-labelledby="t">
<title id="t">${total} exercises in ${labs.length} labs: ${safe(labs.map((l) => `${l.title} (${l.exercises.length})`).join(', '))}</title>
<style>text{font-family:"Segoe UI",system-ui,-apple-system,"Noto Sans",Arial,sans-serif;fill:#edf2fb}.h{font-size:28px;font-weight:700}.key,.n{font-size:15px;fill:#afbdd8}.lab{font-size:17px;font-weight:600}.id{font-size:13px;font-weight:700;fill:#0d2138;text-anchor:middle}</style>
<rect width="${WIDTH}" height="${height}" rx="14" fill="#17233a"/>
<text class="h" x="${LEFT}" y="52">${total} exercises in ${labs.length} labs</text>
${legend}
${rows.join('\n')}
</svg>
`);
console.log(`docs/assets/labs.svg: ${total} exercises, ${labs.length} labs`);
