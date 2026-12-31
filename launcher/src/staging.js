import { spawn } from 'node:child_process';
import { access, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { checkKeep, inside } from './catalog.js';

const SKIP = new Set(['.git', 'target', 'node_modules', '__pycache__', '.pytest_cache', 'vendor', 'dist', '.angular', '.devcontainer', '.vscode',
  '.env', 'compose.yml', 'Dockerfile', '.dockerignore', 'reference', 'exercises', 'interviewer', 'INTERVIEWER_GUIDE.md']);
const skipped = (name) => SKIP.has(name) || /^README(\..+)?\.md$/i.test(name);
const isBinary = (data) => data.subarray(0, 8000).includes(0);
const posix = (p) => p.split(path.sep).join('/');

async function* walk(root, rel = '', keep = []) {
  for (const entry of await readdir(path.join(root, rel), { withFileTypes: true })) {
    const child = path.join(rel, entry.name);
    if (skipped(entry.name) && !(entry.isFile() && keep.includes(posix(child)))) continue;
    if (entry.isDirectory()) yield* walk(root, child, keep);
    else if (entry.isFile()) yield posix(child);
  }
}

/** Copies a folder without spoilers and with LF line endings. */
async function copyTree(root, destDir, exclude = [], keep = []) {
  for await (const file of walk(root, '', keep)) {
    if (exclude.some((x) => file === x || file.startsWith(`${x}/`))) continue;
    const data = await readFile(path.join(root, file));
    const target = path.join(destDir, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, isBinary(data) ? data : data.toString('utf8').replace(/\r\n/g, '\n'));
  }
}

/** Prepares the starting point: Lab code, steps of another exercise and files of this one. */
export async function stage(repoRoot, { source, exclude, keep = [], setup = [], start = null }, destDir) {
  checkKeep(keep);
  await copyTree(inside(repoRoot, source), destDir, exclude, keep);
  for (const patch of setup) await applyStep(destDir, patch);
  if (start) await copyTree(start, destDir, [], keep);
}

/** Keeps git from taking the settings of a repository that contains the folder. */
const outside = (dir) => ({ ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(path.resolve(dir)) });

/** Applies a guide step and returns the files it changes. */
export async function applyStep(destDir, patchText) {
  const patch = patchText.replace(/\r\n/g, '\n');
  const files = [...patch.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1].trim());
  await new Promise((resolve, reject) => {
    const git = spawn('git', ['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'apply', '--whitespace=nowarn', '-'], {
      cwd: destDir, env: outside(destDir),
    });
    let error = '';
    git.stderr.on('data', (d) => { error += d; });
    git.on('error', reject);
    git.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`The step cannot be applied: ${error.trim()}`))));
    git.stdin.end(patch);
  });
  return files;
}

/** Files that differ between two folders: changed, new and deleted. */
export async function changedFiles(baseDir, otherDir, keep = []) {
  const list = async (dir) => { const out = new Set(); for await (const f of walk(dir, '', keep)) out.add(f); return out; };
  const [base, other] = await Promise.all([list(baseDir), list(otherDir)]);
  const changed = [];
  for (const file of new Set([...base, ...other])) {
    if (!base.has(file) || !other.has(file)) changed.push(file);
    else {
      const [a, b] = await Promise.all([baseDir, otherDir].map((d) => readFile(path.join(d, file))));
      if (!a.equals(b)) changed.push(file);
    }
  }
  return changed.sort();
}

/** Lines added and removed in each of those files, as git counts them. */
export async function lineChanges(baseDir, otherDir, files) {
  const out = [];
  for (const file of files) {
    const side = async (dir) => (await access(path.join(dir, file)).then(() => true, () => false) ? path.join(dir, file) : '/dev/null');
    const args = ['diff', '--no-index', '--numstat', '--', await side(baseDir), await side(otherDir)];
    const text = await new Promise((resolve, reject) => {
      let output = '';
      let error = '';
      const git = spawn('git', args, { cwd: baseDir, env: outside(baseDir), stdio: ['ignore', 'pipe', 'pipe'] });
      git.stdout.on('data', (d) => { output += d; });
      git.stderr.on('data', (d) => { error += d; });
      git.on('error', reject);
      // 1 means that they differ.
      git.on('close', (code) => (code <= 1 ? resolve(output) : reject(new Error(`The changes cannot be counted: ${error.trim()}`))));
    });
    // A binary file has "-" instead of a number.
    const [, added, removed] = /^(\d+)\t(\d+)\t/.exec(text) ?? [null, 0, 0];
    out.push({ file, added: Number(added), removed: Number(removed) });
  }
  const sum = (key) => out.reduce((n, f) => n + f[key], 0);
  return { files: out, added: sum('added'), removed: sum('removed') };
}
