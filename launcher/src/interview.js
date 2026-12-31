import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';
import { loadCatalog, loadExercise } from './catalog.js';
import { options as countAll, pick, pool, PROFILES } from './profiles.js';
import { compare, followUps, share, toMarkdown } from './report.js';

const QUESTIONS = 3;
const fail = (message, code = 409) => Object.assign(new Error(message), { code });
const folder = (stateDir) => path.join(stateDir, 'interviews');

/** Writes a file whole or not at all, one write after another. */
function createWriter() {
  const last = new Map();
  return function write(file, text) {
    const next = (last.get(file) ?? Promise.resolve()).then(async () => {
      const body = text();
      if (body === null) return;
      await mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${randomBytes(3).toString('hex')}`;
      await writeFile(tmp, body);
      await rename(tmp, file);
    });
    last.set(file, next.catch(() => {}));
    return next;
  };
}

/** Exercises that this person has solved, read in the guide or seen in an interview. */
export function createHistory(stateDir) {
  const file = path.join(folder(stateDir), 'history.json');
  const done = new Set();
  const write = createWriter();
  return {
    done,
    async load() { for (const key of JSON.parse(await readFile(file, 'utf8').catch(() => '[]'))) done.add(key); },
    mark(key) {
      if (done.has(key)) return;
      done.add(key);
      write(file, () => JSON.stringify([...done])).catch((e) => console.error(e.message));
    },
  };
}

const passed = (t) => t.cases.filter((c) => c.status === 'pass').length;
/** Skipped tests belong to other exercises of the same file. */
const summary = (t) => ({ passed: passed(t), total: t.cases.filter((c) => c.status !== 'skip').length, ok: t.ok, timedOut: t.timedOut });

/**
 * Interviews on top of the learning sessions: one session per exercise, and here the phases, the clock, what is allowed and the report.
 * preparing → ready → running → submitting → (break → running …) → questions → done
 */
export function createInterviews({ sessions, history, repoRoot, stateDir, now = Date.now, random = Math.random }) {
  const all = new Map();
  const working = new Set();
  const connections = new Map();
  const write = createWriter();
  let closing = false;

  const fileOf = (id) => path.join(folder(stateDir), `${id}.json`);
  const persist = (i) => write(fileOf(i.id), () => (all.get(i.id) === i ? JSON.stringify(i) : null));
  const find = (id) => all.get(id) ?? (() => { throw fail(`Interview ${id} does not exist`, 404); })();
  const owner = (session) => [...all.values()].find((i) => i.rounds.some((r) => r.session === session));
  const roundOf = (i, session) => i.rounds.find((r) => r.session === session);
  const current = (i) => i.rounds[i.current];
  const opened = (i) => i.rounds.filter((r) => r.startedAt);

  /** "preparing" ends when the sessions say so. */
  function phaseOf(i) {
    if (i.phase !== 'preparing') return i.phase;
    const states = i.rounds.map((r) => (r.session ? sessions.brief(r.session).status : 'preparing'));
    if (states.includes('failed')) return 'failed';
    return states.includes('preparing') ? 'preparing' : 'ready';
  }
  const need = (i, ...phases) => { if (!phases.includes(phaseOf(i))) throw fail('The interview is not at that point'); return i; };
  const isOpen = (i) => !['questions', 'done', 'failed'].includes(phaseOf(i));
  const leftOf = (i) => (i.phase === 'running' ? Math.max(0, i.deadline - now()) : i.leftMs);

  /** Starts the current exercise again if its container has stopped. */
  async function wake(i) {
    const { session } = current(i);
    if (sessions.brief(session).status === 'stopped') await sessions.resume(session);
  }
  const wakeLater = (i) => { wake(i).catch((e) => console.error(e.message)); };

  async function toQuestions(i) {
    const lists = await Promise.all(i.rounds.map(async (r) => {
      if (!r.startedAt) return [];
      return followUps((await loadExercise(repoRoot, r.key)).variants.find((v) => v.id === r.variant).outro);
    }));
    const unseen = i.rounds.filter((r) => !r.startedAt).map((r) => r.session);
    Object.assign(i, { questions: share(lists, QUESTIONS).map((q) => ({ ...q, shown: false })), phase: 'questions', current: opened(i).length - 1 });
    for (const r of i.rounds) if (!r.startedAt) r.session = null;
    await persist(i);
    for (const id of unseen) sessions.drop(id).catch((e) => console.error(e.message));
  }

  /** Freezes the code, runs the final tests and moves on. It can be repeated from the start after an error or a restart. */
  async function finishRound(i) {
    if (working.has(i.id)) return;
    working.add(i.id);
    let problem = null;
    const round = current(i);
    const gone = () => closing || all.get(i.id) !== i;
    try {
      i.error = null;
      await wake(i);
      if (!round.frozen) {
        round.frozen = await sessions.freeze(round.session);
        await persist(i);
      }
      for (const socket of connections.get(round.session) ?? []) socket.destroy();
      const { tests, suite, baseline } = await sessions.finalRun(round.session);
      if (gone()) return;
      round.final = {
        tests: { ...summary(tests), failed: tests.cases.filter((c) => c.status === 'fail').map((c) => c.title || c.name) },
        suite: { total: suite.total, compared: compare(baseline, suite) },
      };
      if (i.leftMs > 0 && i.current + 1 < i.rounds.length) {
        Object.assign(i, { phase: 'break', current: i.current + 1 });
        await persist(i);
        wakeLater(i);
      } else await toQuestions(i);
    } catch (e) { problem = e.message; } finally { working.delete(i.id); }
    // Only now: "Try again" is ignored while there is work in progress.
    if (problem && !gone()) {
      i.error = problem;
      await persist(i);
    }
  }
  const finishLater = (i) => { finishRound(i).catch((e) => console.error(e)); };

  async function close(i, ended) {
    const round = current(i);
    const late = now() >= i.deadline;
    Object.assign(round, { submittedAt: Math.min(now(), i.deadline), ended: late ? 'time' : ended });
    Object.assign(i, { phase: 'submitting', leftMs: i.deadline - round.submittedAt });
    await persist(i);
    finishLater(i);
  }

  async function reportOf(i) {
    const rounds = await Promise.all(i.rounds.map(async (r) => {
      const exercise = await loadExercise(repoRoot, r.key);
      const base = { session: r.session, title: exercise.title, level: exercise.level, variant: exercise.variants.find((v) => v.id === r.variant).label, opened: Boolean(r.startedAt) };
      return r.startedAt ? { ...base, usedMs: r.submittedAt - r.startedAt, ended: r.ended, confirmed: r.frozen.confirmed, changes: r.frozen.changes, runs: r.runs, ...r.final } : base;
    }));
    return { profile: i.label, minutes: i.minutes, startedAt: i.rounds[0].startedAt, usedMs: rounds.reduce((n, r) => n + (r.usedMs ?? 0), 0), rounds };
  }

  /** What the page sees. The exercises that wait their turn are only a number. */
  async function view(id) {
    const i = find(id);
    const phase = phaseOf(i);
    const busy = i.rounds.map((r) => r.session && sessions.brief(r.session)).filter(Boolean);
    // They are prepared from the last to the first.
    const active = busy.findLast((b) => b.status === 'preparing');
    const { session } = current(i);
    return {
      id, profile: i.label, minutes: i.minutes, phase, session, index: i.current, total: i.rounds.length, leftMs: leftOf(i),
      error: busy.find((b) => b.status === 'failed')?.error ?? i.error ?? null, progress: active?.progress ?? null, log: active?.log ?? [],
      editorOpen: Boolean(session) && sessions.editorOpen(session), ended: opened(i).at(-1)?.ended ?? null,
      questions: await Promise.all((i.questions ?? []).map(async (q) => ({
        title: (await loadExercise(repoRoot, i.rounds[q.round].key)).title, question: marked.parseInline(q.question), answer: q.shown ? marked.parse(q.answer) : null,
      }))),
      report: phase === 'done' ? await reportOf(i) : null,
    };
  }

  /** The session with what the interview adds, and without the task until its clock starts. */
  async function sessionView(session) {
    const i = owner(session);
    const v = await sessions.get(session);
    const hidden = roundOf(i, session).startedAt ? {} : { title: 'Interview', statement: '', lastTest: null, hasApp: false };
    return { ...v, ...hidden, interview: await view(i.id) };
  }

  async function runTests(i, session) {
    if (phaseOf(i) === 'done') return sessions.test(session);
    need(i, 'running');
    if (now() >= i.deadline) throw fail('Time is up');
    const round = roundOf(i, session);
    if (round !== current(i)) throw fail('This exercise is already submitted');
    const atMs = now() - round.startedAt;
    const { lastTest } = await sessions.test(session);
    // The containers of a launcher that is closing stop in the middle of the run.
    if (!closing) round.runs.push({ atMs, ...summary(lastTest) });
    return persist(i);
  }

  const seen = async () => new Set([...history.done, ...(await sessions.list()).map((s) => s.exercise)]);

  return {
    view,
    sessionView,
    owns: (session) => Boolean(owner(session)),
    options: async () => countAll((await loadCatalog(repoRoot)).labs, await seen()),

    async list() {
      return [...all.values()].sort((a, b) => b.createdAt - a.createdAt)
        .map((i) => ({ id: i.id, session: current(i).session, profile: i.label, minutes: i.minutes, phase: phaseOf(i), leftMs: leftOf(i) }));
    },

    /** Learn mode would stop the containers of the interview. */
    checkFree() {
      if ([...all.values()].some(isOpen)) throw fail('You have an interview open. Continue it, or discard it in the menu, before opening something else.');
    },

    async create({ profile, stack, minutes, repeat }) {
      const { labs } = await loadCatalog(repoRoot);
      const chosen = pick(pool(labs, { profile, stack, minutes, repeat: repeat === true, done: await seen() }), minutes, random);
      if (!chosen.length) throw fail('You have done every exercise of this profile that fits in this time. Choose another profile or more time, or include the ones you have done.');
      this.checkFree();
      const i = { id: randomBytes(4).toString('hex'), profile, label: PROFILES.find((p) => p.id === profile).label, minutes, createdAt: now(), phase: 'preparing',
        current: 0, leftMs: minutes * 60_000, deadline: null, error: null, questions: null,
        rounds: chosen.map(({ key, variant }) => ({ key, variant, session: null, startedAt: null, submittedAt: null, ended: null, runs: [], frozen: null, final: null })) };
      all.set(i.id, i);
      try {
        // The first one is prepared last, so that it is the one left running.
        for (const r of i.rounds.toReversed()) r.session = (await sessions.start({ exercise: r.key, variant: r.variant, interview: i.id })).id;
        await persist(i);
      } catch (e) {
        await this.finish(i.id);
        throw e;
      }
      return view(i.id);
    },

    /** Starts the clock of the next exercise. */
    async begin(id) {
      const i = need(find(id), 'ready', 'break');
      await wake(i);
      need(i, 'ready', 'break');
      const round = current(i);
      round.startedAt = now();
      Object.assign(i, { phase: 'running', deadline: now() + i.leftMs });
      history.mark(round.key);
      await persist(i);
      return view(id);
    },

    async submit(id) {
      await close(need(find(id), 'running'), 'submitted');
      return view(id);
    },

    /** Submits what is out of time. The server calls it every second. */
    tick() {
      for (const i of all.values()) if (i.phase === 'running' && now() >= i.deadline) close(i, 'time').catch((e) => console.error(e));
    },

    async retry(id) {
      const i = need(find(id), 'submitting');
      i.error = null;
      finishLater(i);
      return view(id);
    },

    /** Leaves the exercises that remain without opening them. */
    async end(id) {
      await toQuestions(need(find(id), 'break'));
      return view(id);
    },

    async answer(id, n) {
      const i = need(find(id), 'questions', 'done');
      if (!Object.hasOwn(i.questions, String(n))) throw fail('That question does not exist', 404);
      i.questions[n].shown = true;
      await persist(i);
      return view(id);
    },

    async report(id) {
      const i = need(find(id), 'questions', 'done');
      if (i.phase === 'questions') {
        for (const r of opened(i)) await sessions.openGuide(r.session);
        i.phase = 'done';
        await persist(i);
      }
      return view(id);
    },

    async save(id) {
      const i = need(find(id), 'done');
      const report = await reportOf(i);
      const facts = { ...report, rounds: report.rounds.map(({ session, ...r }) => r) };
      return sessions.saveTogether(opened(i).map((r) => r.session), `interview-${i.profile}`, { 'report.md': toMarkdown(report), 'report.json': `${JSON.stringify(facts, null, 2)}\n` });
    },

    async finish(id) {
      const i = find(id);
      all.delete(id);
      await write(fileOf(id), () => null);
      await rm(fileOf(id), { force: true });
      for (const r of i.rounds) if (r.session) await sessions.drop(r.session);
      return { finished: true };
    },

    /** Actions of the page of an exercise. Whatever is not here is refused. */
    async act(action, session, body = {}) {
      const i = owner(session);
      const phase = phaseOf(i);
      const round = roundOf(i, session);
      const over = phase === 'done';
      const refuse = () => fail('This is not available in an interview', 403);
      if (action === 'test') await runTests(i, session);
      else if (action === 'resume') {
        if (!over && (round !== current(i) || !['ready', 'break', 'running'].includes(phase))) throw refuse();
        await sessions.resume(session);
      } else if (action === 'app') {
        if (!over && (round !== current(i) || phase !== 'running')) throw refuse();
        return sessions.app(session);
      } else if (over && action === 'show-step') await sessions.showStep(session, body.step);
      else if (over && action === 'apply-step') await sessions.applyStep(session, body.step);
      else if (over && action === 'restore-mine') await sessions.restoreMine(session);
      else throw refuse();
      return sessionView(session);
    },

    /** Submitted code cannot be edited until the report is open. */
    mayEdit(session) {
      const i = owner(session);
      return !i || phaseOf(i) === 'done' || !roundOf(i, session).frozen;
    },
    /** Connections of an editor, to cut them when its code is frozen. */
    track(session, socket) {
      const open = connections.get(session) ?? new Set();
      connections.set(session, open.add(socket));
      socket.once('close', () => { open.delete(socket); if (!open.size) connections.delete(session); });
    },

    async init() {
      const dir = folder(stateDir);
      await mkdir(dir, { recursive: true });
      for (const name of await readdir(dir)) {
        if (!/^[a-f0-9]{8}\.json$/.test(name)) continue;
        const i = JSON.parse(await readFile(path.join(dir, name), 'utf8'));
        all.set(i.id, i);
      }
      this.tick();
      for (const i of all.values()) {
        if (i.phase === 'submitting') finishLater(i);
        else if (['ready', 'break', 'running'].includes(phaseOf(i))) wakeLater(i);
      }
    },

    /** From here on, what the containers answer means nothing: they are being stopped. */
    async shutdown() {
      closing = true;
      await Promise.all([...all.values()].map(persist));
    },
  };
}
