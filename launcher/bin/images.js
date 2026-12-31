// Work images from the command line. Publishing uses it, so that it builds exactly what the launcher will ask for.
//   node bin/images.js list          every image, bases first: name, local name and published name
//   node bin/images.js build [...]   leaves those images (or all) on this computer: downloads or builds what is missing
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { createDocker } from '../src/docker.js';

const repoRoot = process.env.STACKQUEST_REPO ?? '/repo';
const docker = createDocker({ repoRoot, registry: process.env.STACKQUEST_REGISTRY });
const [command, ...wanted] = process.argv.slice(2);

const folders = (await readdir(path.join(repoRoot, 'workbench'))).filter((n) => n !== 'common').sort();
const found = new Map();
const add = (d) => { d.bases.forEach(add); found.set(d.image, d); };
for (const name of folders) add(await docker.describeImage(name));
const chosen = [...found.values()].filter((d) => !wanted.length || wanted.includes(d.image));

if (command === 'list') {
  for (const d of chosen) console.log([d.image, d.own, d.published || '-'].join(' '));
} else if (command === 'build') {
  for (const d of chosen) {
    const start = Date.now();
    const name = await docker.workImage(d.image, { note: (line) => console.log(line.slice(0, 200)), progress() {} });
    console.log(`READY ${d.image} ${name} ${Math.round((Date.now() - start) / 1000)}s`);
  }
} else {
  console.error('Usage: node bin/images.js list | build [image ...]');
  process.exit(1);
}
