import { randomBytes } from 'node:crypto';
import { chmod, chown, cp, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { marked } from 'marked';
import { inside, loadExercise } from './catalog.js';
import { MEMORY } from './docker.js';
import { parseJUnit } from './junit.js';
import { judge, parseChange, SEVERITIES, toMarkdown } from './review.js';
import { applyStep as patchStep, changedFiles, lineChanges, stage } from './staging.js';

const TEST_LIMIT_MS = 180_000;
const SUITE_LIMIT_MS = 300_000;
const COMMENT_LIMIT = 2000;
const html = (md) => (md ? marked.parse(md) : '');
const fail = (message, code = 409) => Object.assign(new Error(message), { code });

export function createSessions({ docker, repoRoot, stateDir, attemptsDir, editorTtlMs = 5000, saveLimitMs = 15_000, attemptsFolder = 'attempts', ownerOf = repoRoot, autosaveMs = 2000, onDone = () => {} }) {
  const all = new Map();
  const editors = new Map();
  const testing = new Map();
  const resetting = new Set();
  let queue = Promise.resolve();
  /** Operations that change containers run one at a time. */
  const serial = (work) => { const next = queue.then(work); queue = next.catch(() => {}); return next; };

  const dirOf = (id) => path.join(stateDir, id);
  const writes = new Map();
  /** Writes the state in order and never after the session is finished. */
  function persist(s) {
    const next = (writes.get(s.id) ?? Promise.resolve()).then(() => (all.get(s.id) === s ? write(s) : null));
    writes.set(s.id, next.catch(() => {}));
    return next;
  }
  async function write(s) {
    await mkdir(dirOf(s.id), { recursive: true });
    const file = path.join(dirOf(s.id), 'state.json');
    const tmp = `${file}.${randomBytes(3).toString('hex')}`;
    await writeFile(tmp, JSON.stringify(s));
    await rename(tmp, file);
  }
  const find = (id) => all.get(id) ?? (() => { throw fail(`Session ${id} does not exist`, 404); })();
  const active = (id) => { const s = find(id); if (s.status !== 'running') throw fail('The session is not running'); return s; };
  /** Help and changes of a learning session: an interview has none of them, and is saved and finished as a whole. */
  const learning = (s) => { if (s.interview) throw fail('This is not available in an interview', 403); return s; };
  /** The answers are open: after giving up or, in a review, after sending it. */
  const revealed = (s) => Boolean(s.gaveUp || s.sentAt);
  const surrendered = (s) => { if (!revealed(s)) throw fail('Steps are only shown after giving up'); return s; };
  const byToken = (token) => [...all.values()].find((s) => token && s.token === token) ?? (() => { throw fail('Invalid token', 403); })();

  async function load(s) {
    const exercise = await loadExercise(repoRoot, s.exercise);
    const variant = exercise.variants.find((v) => v.id === s.variant);
    if (!variant) throw fail(`Variant ${s.variant} does not exist`, 404);
    return { exercise, variant };
  }

  const byPlace = (at) => (m) => m.file === at.file && m.row === at.row;
  /** The comparison of a review. It is made each time and only once the answers are open, so there is no copy of it to leak. */
  function compared(s, variant) {
    if (!revealed(s)) return null;
    const { problems, fine } = variant.review;
    return judge(parseChange(variant.change), {
      problems: problems.map((p, i) => ({ ...p, title: variant.steps[i].title, text: html(variant.steps[i].text) })),
      fine: fine.map((f) => ({ ...f, text: html(f.text) })),
    }, s.marks ?? []);
  }
  const reviewOf = (s, variant) => {
    const result = compared(s, variant);
    return { files: parseChange(variant.change), marks: s.marks ?? [], result: result && { ...result, sent: Boolean(s.sentAt) } };
  };
  /** Variant of a review that still takes comments. */
  async function reviewing(s) {
    const { exercise, variant } = await load(learning(s));
    if (!variant.review) throw fail('This exercise is not a review', 404);
    if (revealed(s)) throw fail('This review is already closed. Start over to try again.');
    return { exercise, variant };
  }

  async function get(id) {
    const s = find(id);
    const { exercise, variant } = await load(s);
    const guide = revealed(s) ? {
      intro: html(variant.intro), outro: html(variant.outro), applied: s.applied ?? 0,
      steps: variant.steps.map((x) => ({ title: x.title, text: html(x.text) })),
    } : null;
    // Before the guide is open, nothing that helps: neither the level nor the identifier, which has the level in it.
    if (s.interview) {
      return {
        id: s.id, interview: s.interview, title: exercise.title, variant: variant.label, open: variant.open, status: s.status, error: s.error ?? null,
        log: s.log.slice(-8), progress: s.progress ?? null, testing: testing.has(id), lastTest: s.lastTest ?? null, statement: html(exercise.statement),
        hints: [], hintsTotal: 0, hasApp: Boolean(variant.app), attempts: attemptsFolder, resumes: s.resumes ?? 0, guide, ...(guide && { level: exercise.level }),
      };
    }
    return {
      id: s.id, exercise: s.exercise, title: exercise.title, lab: exercise.lab, level: exercise.level, minutes: exercise.minutes,
      variant: variant.label, variantId: s.variant, open: variant.open, status: s.status, error: s.error ?? null, log: s.log.slice(-8), progress: s.progress ?? null,
      createdAt: s.createdAt, elapsedMs: s.elapsedMs, testing: testing.has(id), lastTest: s.lastTest ?? null,
      statement: html(exercise.statement), hintsTotal: variant.hints.length,
      hints: variant.hints.slice(0, s.hintsShown).map((h) => ({ text: h.text })),
      hasApp: Boolean(variant.app), attempts: attemptsFolder, guide,
      ...(variant.review ? { review: reviewOf(s, variant) } : { stepsTotal: variant.steps.length }),
    };
  }

  /** Asks the editor to write pending changes and waits for its confirmation. */
  async function flush(id) {
    const e = editors.get(id);
    if (!e || Date.now() - e.seen >= editorTtlMs) {
      // The extension has not started yet: the editor saves by itself after 400 ms.
      await new Promise((r) => setTimeout(r, autosaveMs));
      return;
    }
    const target = e.wanted += 1;
    let timer;
    const saved = await new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), saveLimitMs);
      e.waiting.push({ target, resolve });
    });
    clearTimeout(timer);
    if (!saved) throw fail('The editor did not save your changes in time. Try again.');
  }

  async function stopOthers(id) {
    for (const s of all.values()) {
      if (s.id !== id && s.status === 'running') {
        await docker.stop(s.id);
        s.status = 'stopped';
        await persist(s);
      }
    }
  }

  /** Runs a test command on the code of the session and reads its report. */
  async function runTests(id, variant, command, limit) {
    for (const x of variant.services) if (x.reset) await docker.execService(id, x.name, x.reset);
    const run = await docker.exec(id, `rm -f ${variant.report}; ${command}`, limit);
    const report = parseJUnit((await docker.exec(id, `cat ${variant.report} 2>/dev/null`, 20_000)).output);
    return { ok: run.code === 0 && report.total > 0 && report.failed === 0, timedOut: run.timedOut, ...report, output: run.output.slice(-20_000) };
  }

  const openWorkbench = (s, variant, image) =>
    docker.startWorkbench(s.id, { image, env: variant.env, token: s.token, memory: MEMORY[variant.image] ?? '2g', hosts: variant.hosts });

  async function prepare(s) {
    const note = (line) => { s.log = [...s.log, line].slice(-40); };
    const report = { note, progress(p) { s.progress = p; } };
    try {
      const { variant } = await load(s);
      const check = await docker.preflight();
      if (!check.ok) throw new Error(check.problems.join(' '));
      check.problems.forEach(note);
      await stopOthers(s.id);
      await docker.ensureNetwork();
      const image = await docker.workImage(variant.image, report);
      for (const service of variant.services) await docker.serviceImage(service.image, report);
      note('Copying the exercise');
      const base = path.join(dirOf(s.id), 'base');
      await stage(repoRoot, variant, base);
      await docker.createWorkspace(s.id);
      await docker.writeWorkspace(s.id, base, image, variant.links);
      for (const service of variant.services) {
        note(`Starting ${service.name}`);
        await docker.startService(s.id, service);
      }
      note('Opening the editor');
      await openWorkbench(s, variant, image);
      if (s.interview) {
        note('Running all the tests once, to compare at the end');
        const { total, cases } = await runTests(s.id, variant, variant.suite, SUITE_LIMIT_MS).catch(() => ({ total: 0, cases: [] }));
        s.baseline = { total, cases: cases.map(({ name, status }) => ({ name, status })) };
      }
      Object.assign(s, { image, appPort: variant.app?.port ?? null, status: 'running' });
    } catch (error) {
      Object.assign(s, { status: 'failed', error: error.message });
      await docker.remove(s.id).catch(() => {});
    }
    await persist(s);
  }

  /** Folder with the exercise after applying the first `n` steps. */
  async function stepDir(s, n) {
    const { variant } = await load(s);
    if (!Number.isInteger(n) || n < 1 || n > variant.steps.length) throw fail(`Step ${n} does not exist`, 404);
    const dir = path.join(dirOf(s.id), `step-${n}`);
    if (!(await stat(dir).catch(() => null))) {
      const tmp = `${dir}.tmp`;
      await rm(tmp, { recursive: true, force: true });
      await cp(path.join(dirOf(s.id), 'base'), tmp, { recursive: true });
      for (const step of variant.steps.slice(0, n)) await patchStep(tmp, step.patch);
      await rename(tmp, dir);
    }
    return { dir, files: await changedFiles(path.join(dirOf(s.id), 'base'), dir, variant.keep) };
  }

  async function withCopy(s, work) {
    const dir = await mkdtemp(path.join(tmpdir(), 'stackquest-'));
    try { await docker.readWorkspace(s.id, dir); return await work(dir); } finally { await rm(dir, { recursive: true, force: true }); }
  }

  /** Keeps the code as "my version", to compare it with the guide and go back to it. */
  async function keepMine(s) {
    await flush(s.id);
    const mine = path.join(dirOf(s.id), 'mine');
    await rm(mine, { recursive: true, force: true });
    await withCopy(s, (dir) => cp(dir, mine, { recursive: true }));
  }

  const changesOf = async (s, dir, variant) => changedFiles(path.join(dirOf(s.id), 'base'), dir, variant.keep);

  /** Copies the changed files of `dir` to `target`, with a summary, and returns them. */
  async function copyChanges(s, variant, dir, target, summary) {
    const files = await changesOf(s, dir, variant);
    await mkdir(target, { recursive: true });
    const deleted = [];
    for (const f of files) {
      if (await stat(path.join(dir, f)).catch(() => null)) await cp(path.join(dir, f), path.join(target, f));
      else deleted.push(f);
    }
    await writeFile(path.join(target, 'summary.json'), `${JSON.stringify({ ...summary, deleted }, null, 2)}\n`);
  }
  const stamp = () => new Date().toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');
  const needFolder = () => {
    if (!attemptsFolder) throw fail('StackQuest was started without a folder to save in. Close it and copy the whole command from the README: it includes the folder.');
  };

  /** On Linux, keeps saved attempts from being owned by root. */
  async function giveToOwner(target) {
    const { uid, gid } = await stat(ownerOf);
    const own = async (p) => {
      // Docker creates a missing folder as root and does not say who the user is: at least they can edit and delete it.
      if (uid === 0) await chmod(p, (await stat(p)).isDirectory() ? 0o777 : 0o666).catch(() => {});
      else await chown(p, uid, gid).catch(() => {});
      if ((await stat(p)).isDirectory()) for (const f of await readdir(p)) await own(path.join(p, f));
    };
    if (uid === 0) await chmod(attemptsDir, 0o777).catch(() => {});
    else await chown(attemptsDir, uid, gid).catch(() => {});
    await own(target);
  }

  const drop = (id) => serial(async () => {
    find(id);
    await docker.remove(id);
    all.delete(id);
    editors.delete(id);
    await writes.get(id);
    writes.delete(id);
    await rm(dirOf(id), { recursive: true, force: true });
    return { finished: true };
  });

  /** What only an interview does with its sessions. */
  const forInterviews = {
    drop,
    brief: (id) => { const { status, error = null, progress = null, log } = find(id); return { status, error, progress, log: log.slice(-8) }; },
    /** The extension of the editor has answered a moment ago. */
    editorOpen: (id) => Date.now() - (editors.get(id)?.seen ?? 0) < Math.max(editorTtlMs, 1000),

    /** Keeps the code as it is now. From here on, the interview only looks at this copy. */
    async freeze(id) {
      const s = active(id);
      const confirmed = await flush(id).then(() => true, () => false);
      const { variant } = await load(s);
      const dir = path.join(dirOf(id), 'submitted');
      const tmp = `${dir}.tmp`;
      await rm(tmp, { recursive: true, force: true });
      await withCopy(s, (copy) => cp(copy, tmp, { recursive: true }));
      await rm(dir, { recursive: true, force: true });
      await rename(tmp, dir);
      return { confirmed, changes: await lineChanges(path.join(dirOf(id), 'base'), dir, await changesOf(s, dir, variant)) };
    },

    /** Tests of the exercise and the whole suite, after any run in progress. */
    async finalRun(id) {
      const s = active(id);
      while (testing.has(id)) await testing.get(id);
      let end;
      testing.set(id, new Promise((r) => { end = r; }));
      try {
        const { variant } = await load(s);
        const tests = await runTests(id, variant, variant.test, TEST_LIMIT_MS);
        const suite = variant.suite === variant.test ? tests : await runTests(id, variant, variant.suite, SUITE_LIMIT_MS);
        if (!await docker.running(id)) throw fail('The exercise stopped in the middle of the tests. Your code is kept.');
        s.lastTest = { at: Date.now(), ...tests };
        s.submittedOk = tests.ok;
        await persist(s);
        return { tests, suite, baseline: s.baseline ?? null };
      } finally { testing.delete(id); end(); }
    },

    /** The guide, with the submitted code as "my version". */
    async openGuide(id) {
      const s = find(id);
      await cp(path.join(dirOf(id), 'submitted'), path.join(dirOf(id), 'mine'), { recursive: true });
      s.gaveUp = true;
      await persist(s);
    },

    /** One folder with the submitted code of each session and the files of the interview. */
    async saveTogether(ids, name, files) {
      needFolder();
      const saved = `${stamp()}-${name}`;
      const target = path.join(attemptsDir, saved);
      await mkdir(target, { recursive: true });
      for (const id of ids) {
        const s = find(id);
        const { variant } = await load(s);
        await copyChanges(s, variant, path.join(dirOf(id), 'submitted'), path.join(target, `${s.exercise.replace('/', '-')}-${s.variant}`),
          { exercise: s.exercise, variant: s.variant, passed: s.submittedOk ?? null });
      }
      for (const [file, text] of Object.entries(files)) await writeFile(path.join(target, file), text);
      await giveToOwner(target);
      return { saved };
    },
  };

  return {
    ...forInterviews,
    get,
    idle: () => queue,

    async init() {
      await mkdir(stateDir, { recursive: true });
      for (const id of await readdir(stateDir)) {
        const raw = await readFile(path.join(stateDir, id, 'state.json'), 'utf8').catch(() => null);
        if (!raw) continue;
        const s = JSON.parse(raw);
        all.set(s.id, s);
        s.seen = 0;
        if (s.status === 'preparing') {
          Object.assign(s, { status: 'failed', error: 'Preparation was interrupted. Start the exercise again.' });
          await docker.remove(s.id).catch(() => {});
        } else if (s.status === 'running' && !(await docker.running(s.id))) s.status = 'stopped';
        if (!s.interview && (revealed(s) || s.lastTest?.ok)) onDone(s.exercise);
        await persist(s);
      }
    },

    async list() {
      const views = await Promise.all([...all.values()].filter((s) => !s.interview).map(({ id }) => get(id).catch(() => null)));
      return views.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt)
        .map(({ id, exercise, title, lab, level, variant, status, error, elapsedMs, createdAt }) => ({ id, exercise, title, lab, level, variant, status, error, elapsedMs, createdAt }));
    },

    async start({ exercise, variant, interview = null }) {
      const s = { id: randomBytes(4).toString('hex'), token: randomBytes(24).toString('hex'), appToken: randomBytes(16).toString('hex'), appPort: null, exercise: String(exercise), variant: String(variant),
        status: 'preparing', createdAt: Date.now(), elapsedMs: 0, seen: 0, hintsShown: 0, gaveUp: false, log: [], ...(interview && { interview }) };
      await load(s);
      all.set(s.id, s);
      await persist(s);
      serial(() => prepare(s));
      return get(s.id);
    },

    resume: (id) => serial(async () => {
      const s = find(id);
      if (s.status === 'running') return get(id);
      if (s.status !== 'stopped') throw fail('This session cannot be continued');
      const { variant } = await load(s);
      await stopOthers(id);
      await docker.ensureNetwork();
      // A Docker clean-up may have deleted the stopped containers; the code is still in its volume.
      const services = [];
      for (const x of variant.services) {
        if (await docker.exists(id, x.name)) services.push(x);
        else await docker.startService(id, x);
      }
      const kept = await docker.exists(id, 'work');
      if (kept || services.length) await docker.resume(id, services, kept);
      if (!kept) {
        s.image = await docker.workImage(variant.image);
        await openWorkbench(s, variant, s.image);
      }
      Object.assign(s, { status: 'running', seen: 0, resumes: (s.resumes ?? 0) + 1 });
      await persist(s);
      return get(id);
    }),

    /** Adds time only while the page is open. */
    async touch(id, now = Date.now()) {
      const s = find(id);
      if (s.status !== 'running') return;
      if (s.seen && now > s.seen && now - s.seen < 15_000) s.elapsedMs += now - s.seen;
      s.seen = now;
      await persist(s);
    },

    async test(id) {
      const s = active(id);
      if ((await load(s)).variant.review) throw fail('A review is not checked with tests: send it when it is ready');
      if (testing.has(id)) throw fail('A test run is already in progress');
      let end;
      testing.set(id, new Promise((r) => { end = r; }));
      try {
        await flush(id);
        const { variant } = await load(s);
        s.lastTest = { at: Date.now(), ...await runTests(id, variant, variant.test, TEST_LIMIT_MS) };
        if (s.lastTest.ok && !s.interview) onDone(s.exercise);
        await persist(s);
      } finally { testing.delete(id); end(); }
      return get(id);
    },

    /** State of the application of the exercise. Asking for it the first time starts it. */
    async app(id) {
      const s = active(id);
      const { variant } = await load(s);
      if (!variant.app) throw fail('This exercise does not have an application', 404);
      const host = `${s.appToken}.localhost`;
      const status = resetting.has(id) ? null : await docker.appStatus(id);
      if (!status && !resetting.has(id)) await docker.startApp(id, variant.app);
      return { host, ...(status ?? { state: 'starting', generation: 0, processes: [] }) };
    },

    /** Session and port behind a token of the application, only while the session runs. */
    appTarget(token) {
      const s = [...all.values()].find((x) => token && x.appToken === token);
      return s?.status === 'running' && s.appPort ? { id: s.id, port: s.appPort } : null;
    },

    async hint(id) {
      const s = learning(active(id));
      const { variant } = await load(s);
      s.hintsShown = Math.min(s.hintsShown + 1, variant.hints.length);
      await persist(s);
      return get(id);
    },

    async giveUp(id) {
      const s = learning(active(id));
      if (!revealed(s)) {
        await keepMine(s);
        s.gaveUp = true;
        onDone(s.exercise);
        await persist(s);
      }
      return get(id);
    },

    /** Writes the comment of a line of the change. A line has one comment at most. */
    async reviewComment(id, { file, row, severity, text }) {
      const s = active(id);
      const { variant } = await reviewing(s);
      const lines = parseChange(variant.change).find((f) => f.path === file)?.rows;
      if (!lines || !Number.isInteger(row) || !lines[row]) throw fail('That line is not in the change', 400);
      if (!SEVERITIES.includes(severity)) throw fail('Say how serious it is', 400);
      if (typeof text !== 'string' || !text.trim()) throw fail('Write what is wrong', 400);
      if (text.length > COMMENT_LIMIT) throw fail(`A comment can have ${COMMENT_LIMIT} characters at most`, 400);
      const mark = { file, row, severity, text: text.trim() };
      const marks = s.marks ?? [];
      s.marks = marks.some(byPlace(mark)) ? marks.map((m) => (byPlace(mark)(m) ? mark : m)) : [...marks, mark];
      await persist(s);
      return get(id);
    },

    async reviewDelete(id, at) {
      const s = active(id);
      await reviewing(s);
      s.marks = (s.marks ?? []).filter((m) => !byPlace(at)(m));
      await persist(s);
      return get(id);
    },

    /** Closes the review and opens the answers. */
    async reviewSend(id) {
      const s = active(id);
      await reviewing(s);
      if (!s.marks?.length) throw fail('Your review has no comments yet');
      await keepMine(s);
      s.sentAt = Date.now();
      onDone(s.exercise);
      await persist(s);
      return get(id);
    },

    async showStep(id, n) {
      const s = surrendered(active(id));
      const { files } = await stepDir(s, n);
      s.view = { seq: (s.view?.seq ?? 0) + 1, step: n, files };
      await persist(s);
      return get(id);
    },

    async applyStep(id, n) {
      const s = surrendered(active(id));
      const { dir, files } = await stepDir(s, n);
      await flush(id);
      await docker.writeFiles(id, dir, files);
      s.applied = n;
      await persist(s);
      return get(id);
    },

    async restoreMine(id) {
      const s = surrendered(active(id));
      const { variant } = await load(s);
      const { files } = await stepDir(s, variant.steps.length);
      const mine = path.join(dirOf(id), 'mine');
      const present = [];
      for (const f of files) if (await stat(path.join(mine, f)).catch(() => null)) present.push(f);
      await flush(id);
      await docker.writeFiles(id, mine, present);
      s.applied = 0;
      await persist(s);
      return get(id);
    },

    async save(id) {
      const s = learning(active(id));
      needFolder();
      await flush(id);
      const { exercise, variant } = await load(s);
      return withCopy(s, async (dir) => {
        if (!s.marks?.length && !(await changesOf(s, dir, variant)).length) return { saved: null };
        const saved = `${stamp()}-${s.exercise.replace('/', '-')}-${s.variant}`;
        const target = path.join(attemptsDir, saved);
        await copyChanges(s, variant, dir, target, { exercise: s.exercise, variant: s.variant, minutes: Math.round(s.elapsedMs / 60_000), hints: s.hintsShown,
          gaveUp: s.gaveUp, passed: (variant.review ? s.sentAt && compared(s, variant).ok : s.lastTest?.ok) ?? null });
        if (variant.review) await writeFile(path.join(target, 'review.md'), toMarkdown({ title: exercise.title, change: parseChange(variant.change), marks: s.marks ?? [], result: compared(s, variant) }));
        await giveToOwner(target);
        return { saved };
      });
    },

    reset: (id) => serial(async () => {
      const s = learning(active(id));
      await flush(id);
      const { variant } = await load(s);
      resetting.add(id);
      try {
        if (variant.app) await docker.stopApp(id);
        await docker.writeWorkspace(id, path.join(dirOf(id), 'base'), s.image, variant.links);
        if (variant.app) for (const x of variant.services) await docker.recreateService(id, x);
      } finally { resetting.delete(id); }
      Object.assign(s, { hintsShown: 0, gaveUp: false, applied: 0, view: null, lastTest: null, elapsedMs: 0, seen: 0, marks: [], sentAt: null });
      await persist(s);
      return get(id);
    }),

    finish: async (id) => { learning(find(id)); return drop(id); },

    /** Closing the launcher stops the containers; the code stays in its volume. */
    shutdown: () => serial(() => stopOthers(null)),

    async internalState(token) {
      const s = byToken(token);
      const e = editors.get(s.id) ?? { wanted: 0, waiting: [] };
      e.seen = Date.now();
      editors.set(s.id, e);
      const { exercise, variant } = await load(s);
      return { flush: e.wanted, title: exercise.title, hints: variant.hints.slice(0, s.hintsShown), hintsTotal: s.interview ? 0 : variant.hints.length, view: revealed(s) ? s.view ?? null : null };
    },

    /** The editor confirms that it has saved everything requested up to `seq`. */
    internalSaved(token, seq) {
      const e = editors.get(byToken(token).id);
      if (!e) return {};
      e.waiting.filter((w) => w.target <= seq).forEach((w) => w.resolve(true));
      e.waiting = e.waiting.filter((w) => w.target > seq);
      return {};
    },

    async internalFile(token, step, file) {
      const s = surrendered(byToken(token));
      const { dir, files } = await stepDir(s, step);
      if (!files.includes(file)) throw fail('That file does not exist in this step', 404);
      return readFile(inside(dir, file), 'utf8');
    },
  };
}
