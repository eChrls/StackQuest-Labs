import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';

const LEVELS = new Set(['easy', 'intermediate', 'advanced', 'sql']);
const text = async (file) => (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');
const yaml = async (file) => parse(await text(file));

/** Resuelve una ruta y garantiza que no sale de `root`. */
export function inside(root, ...parts) {
  const base = path.resolve(root);
  const full = path.resolve(base, ...parts);
  if (full !== base && !full.startsWith(base + path.sep)) {
    throw new Error(`Ruta fuera del repositorio: ${parts.join('/')}`);
  }
  return full;
}

// The only skipped files a variant may bring back: none of them can hold a solution or a secret.
const KEEPABLE = new Set(['compose.yml', 'Dockerfile', '.dockerignore']);
const PRIVATE = new Set(['reference', 'exercises', 'interviewer']);

/** Validates the `keep` paths of a variant, relative to its `source`. */
export function checkKeep(keep = []) {
  const allowed = (p) => {
    const parts = typeof p === 'string' ? p.split('/') : [''];
    return KEEPABLE.has(parts.pop()) && parts.every((d) => d && d !== '.' && d !== '..' && !PRIVATE.has(d));
  };
  if (!Array.isArray(keep) || !keep.every(allowed)) {
    throw new Error(`keep only accepts paths to ${[...KEEPABLE].join(', ')}: ${JSON.stringify(keep)}`);
  }
  return keep;
}

export async function loadCatalog(repoRoot) {
  const { labs } = await yaml(path.join(repoRoot, 'launcher/catalog.yaml'));
  return {
    labs: await Promise.all(labs.map(async (lab) => ({
      id: lab.id,
      dir: lab.dir,
      title: lab.title,
      exercises: await Promise.all(lab.exercises.map(async (e) => {
        if (!LEVELS.has(e.level)) throw new Error(`Nivel desconocido en ${lab.id}/${e.id}: ${e.level}`);
        const entry = { key: `${lab.id}/${e.id}`, id: e.id, level: e.level, title: e.title, playable: Boolean(e.path), variants: [] };
        if (e.path) {
          const config = await yaml(inside(repoRoot, lab.dir, e.path, 'exercise.yaml'));
          entry.minutes = config.minutes;
          entry.variants = Object.entries(config.variants).map(([id, v]) => ({ id, label: v.label }));
        }
        return entry;
      })),
    }))),
  };
}

/** Parches de otro ejercicio del mismo lab que se dan por hechos al empezar. */
async function solved(repoRoot, lab, id, variant) {
  const entry = lab.exercises.find((e) => e.id === id);
  if (!entry?.path) throw new Error(`${lab.id}/${id} no tiene versión web y no puede ser punto de partida`);
  const dir = inside(repoRoot, lab.dir, entry.path, variant, 'steps');
  const names = (await readdir(dir)).filter((n) => n.endsWith('.patch')).sort();
  return Promise.all(names.map((n) => text(path.join(dir, n))));
}

const optionalDir = (dir) => access(dir).then(() => dir, () => null);

export async function loadExercise(repoRoot, key) {
  const { labs } = await yaml(path.join(repoRoot, 'launcher/catalog.yaml'));
  const lab = labs.find((l) => key.startsWith(`${l.id}/`));
  const entry = lab?.exercises.find((e) => `${lab.id}/${e.id}` === key);
  if (!entry) throw new Error(`El ejercicio ${key} no existe`);
  if (!entry.path) throw new Error(`El ejercicio ${key} aún no tiene versión web`);
  const dir = inside(repoRoot, lab.dir, entry.path);
  const config = await yaml(path.join(dir, 'exercise.yaml'));
  const variants = await Promise.all(Object.entries(config.variants).map(async ([id, v]) => {
    inside(repoRoot, v.source);
    const guide = parseWalkthrough(await text(path.join(dir, id, 'en/walkthrough.md')));
    return {
      id,
      label: v.label,
      image: v.image,
      source: v.source,
      exclude: v.exclude ?? [],
      keep: checkKeep(v.keep),
      open: v.open,
      test: v.test,
      suite: v.suite ?? v.test,
      report: v.report,
      env: v.env ?? {},
      services: v.services ?? [],
      setup: v.after ? await solved(repoRoot, lab, v.after, id) : [],
      start: await optionalDir(path.join(dir, id, 'start')),
      hints: await yaml(path.join(dir, id, 'en/hints.yaml')),
      ...guide,
      steps: await Promise.all(guide.steps.map(async (s, i) => ({
        ...s, patch: await text(path.join(dir, id, 'steps', `${String(i + 1).padStart(2, '0')}.patch`)),
      }))),
    };
  }));
  return {
    key, id: entry.id, lab: lab.title, title: entry.title, level: entry.level, minutes: config.minutes, dir,
    statement: await text(path.join(dir, 'en/statement.md')), variants,
  };
}

/** Separa la guía en introducción, pasos («## Step N: title») y cierre. */
export function parseWalkthrough(source) {
  const [intro, ...sections] = source.split(/^(?=## )/m);
  const steps = [];
  let before = intro;
  let after = '';
  for (const section of sections) {
    const match = section.match(/^## (?:Step|Paso) \d+: (.+)\n/);
    if (match) steps.push({ title: match[1].trim(), text: section.slice(match[0].length).trim() });
    else if (steps.length === 0) before += section;
    else after += section;
  }
  return { walkthrough: source, intro: before.trim(), outro: after.trim(), steps };
}
