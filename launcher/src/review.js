export const SEVERITIES = ['blocking', 'important', 'minor'];
const KINDS = new Set(['correctness', 'concurrency', 'security', 'performance', 'tests', 'maintainability']);
/** Lines around a problem where a comment still counts for it. */
const MARGIN = 3;

/** Reads a git patch: per file, its lines with their number before and after. */
export function parseChange(patch) {
  const files = [];
  let file; let old; let next; let left = 0;
  let block = -1;
  for (const line of patch.replace(/\r\n/g, '\n').split('\n')) {
    const hunk = left <= 0 && /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk) {
      [old, next] = [Number(hunk[1]), Number(hunk[3])];
      left = Number(hunk[2] ?? 1) + Number(hunk[4] ?? 1);
      block += 1;
    } else if (left > 0 && !line.startsWith('\\')) {
      const type = line[0] ?? ' ';
      file.rows.push({ block, type, old: type === '+' ? null : old, new: type === '-' ? null : next, text: line.slice(1) });
      if (type !== '+') { old += 1; left -= 1; }
      if (type !== '-') { next += 1; left -= 1; }
      if (type === '+') file.added += 1;
      if (type === '-') file.removed += 1;
    } else if (line.startsWith('diff --git ')) {
      file = { path: '', status: 'changed', added: 0, removed: 0, rows: [] };
      files.push(file);
      block = -1;
    } else if (line.startsWith('new file')) file.status = 'new';
    else if (line.startsWith('deleted file')) file.status = 'deleted';
    else if (/^(---|\+\+\+) [ab]\//.test(line)) file.path = line.slice(6).trim();
  }
  return files;
}

const squash = (s) => s.replace(/\s+/g, '');

/** Lines of a place of review.yaml: a whole file, one line, or from one to another. */
function locate(change, { file: name, from, to }) {
  const file = change.find((f) => f.path === name);
  if (!file) throw new Error(`${name} is not in the change`);
  if (!from) return { file: name, first: 0, last: file.rows.length - 1 };
  const has = (text) => (r) => squash(r.text).includes(squash(text));
  const first = file.rows.findIndex(has(from));
  if (first < 0) throw new Error(`"${from}" is not in the change of ${name}`);
  if (file.rows.filter(has(from)).length > 1) throw new Error(`"${from}" is more than once in the change of ${name}`);
  const last = to ? file.rows.findIndex((r, i) => i >= first && has(to)(r)) : first;
  if (last < 0) throw new Error(`"${to}" is not in the change of ${name} after "${from}"`);
  return { file: name, first, last };
}

/** Lines between a comment and a place. Another file or another block of the change is infinitely far. */
function distance(change, place, mark) {
  if (place.file !== mark.file) return Infinity;
  const { rows } = change.find((f) => f.path === place.file);
  const near = Math.min(Math.max(mark.row, place.first), place.last);
  return rows[near].block === rows[mark.row]?.block ? Math.abs(near - mark.row) : Infinity;
}

/** Compares the place of each comment with the list. What the comments say is not judged. */
export function judge(change, { problems, fine }, marks) {
  const entries = (list) => list.map(({ at, title, text, severity, kind }) => ({ title, text, severity, kind, places: at.map((p) => locate(change, p)), marks: [] }));
  const all = { problems: entries(problems), fine: entries(fine) };
  const other = [];
  for (const [i, mark] of marks.entries()) {
    const near = [...all.problems, ...all.fine].flatMap((entry) => entry.places.map((p) => ({ entry, far: distance(change, p, mark), size: p.last - p.first })))
      // Next to something fine, a comment may be about anything else: only its own lines count.
      .filter((x) => x.far <= (all.fine.includes(x.entry) ? 0 : MARGIN));
    // The nearest one, and on its very lines the most precise.
    const [best] = near.sort((a, b) => a.far - b.far || (a.far ? 0 : a.size - b.size));
    if (best) best.entry.marks.push(i); else other.push(i);
  }
  const found = all.problems.filter((p) => p.marks.length).length;
  const blockingMissed = all.problems.filter((p) => p.severity === 'blocking' && !p.marks.length).length;
  const outOfPlace = other.length + all.fine.reduce((n, f) => n + f.marks.length, 0);
  const show = (list) => list.map(({ places, ...entry }) => ({ ...entry, place: places[0] }));
  return {
    ok: !blockingMissed && found >= Math.ceil(all.problems.length * 0.6) && outOfPlace * 2 <= found,
    found, total: all.problems.length, blockingMissed, outOfPlace, problems: show(all.problems), fine: show(all.fine), other,
  };
}

/** What is wrong with the files of a review exercise, or an empty list. */
export function checkReview({ change: patch, review, steps }) {
  const change = parseChange(patch);
  const wrong = [];
  const size = change.reduce((n, f) => n + f.added + f.removed, 0);
  if (size < 60 || size > 200) wrong.push(`the change has ${size} lines: it needs 60 to 200`);
  const { problems, fine } = review;
  if (problems.length < 4 || problems.length > 7) wrong.push(`there are ${problems.length} problems: it needs 4 to 7`);
  if (!fine.length || fine.length > 2) wrong.push('it needs one or two things that look wrong and are right');
  if (steps.length !== problems.length) wrong.push(`the guide needs one step per problem, in the same order: ${steps.length} steps and ${problems.length} problems`);
  let lost = false;
  const check = (name, entry) => {
    try { if (!entry.at?.length) throw new Error('it has no place'); entry.at.forEach((p) => locate(change, p)); } catch (e) { lost = true; wrong.push(`${name}: ${e.message}`); }
  };
  for (const [i, p] of problems.entries()) {
    const name = `problem ${i + 1}`;
    if (!SEVERITIES.includes(p.severity)) wrong.push(`${name}: unknown severity ${p.severity}`);
    if (!KINDS.has(p.kind)) wrong.push(`${name}: unknown kind ${p.kind}`);
    if (steps[i] && !(/\*\*Impact\.\*\*/.test(steps[i].text) && /^```/m.test(steps[i].text))) wrong.push(`${name}: its step needs an **Impact.** and a better version of the code`);
    check(name, p);
  }
  for (const [i, f] of fine.entries()) {
    if (!f.title || !f.text) wrong.push(`fine ${i + 1}: it needs a title and an explanation`);
    check(`fine ${i + 1}`, f);
  }
  if (lost) return wrong;
  const on = (entry) => entry.at.map((p) => { const { file, first } = locate(change, p); return { file, row: first }; });
  const best = (key) => review[key].map((entry, i) => {
    for (const mark of on(entry)) if (!judge(change, review, [mark])[key][i].marks.length) wrong.push(`${key === 'fine' ? 'fine' : 'problem'} ${i + 1}: a comment on ${mark.file}, its own place, counts for something else`);
    return on(entry)[0];
  });
  best('fine');
  if (!judge(change, review, best('problems')).ok) wrong.push('the complete review does not pass');
  const every = (n) => change.flatMap((f) => f.rows.map((_, row) => ({ file: f.path, row }))).filter((_, i) => i % n === 0);
  if (judge(change, review, []).ok) wrong.push('an empty review passes');
  if (judge(change, review, every(1)).ok) wrong.push('a review that marks everything passes');
  if (judge(change, review, every(6)).ok) wrong.push('a review that marks one line of every six passes');
  return wrong;
}

/** What the proof says, run with the change: every problem needs tests named problem_N, and all of them fail. */
export function unproven(problems, cases) {
  const wrong = [];
  const own = problems.map(() => []);
  for (const c of cases) {
    const n = Number(c.title.match(/(?:^|[^a-z])problem_(\d+)/)?.[1]);
    if (own[n - 1]) own[n - 1].push(c);
    else if (n) wrong.push(`"${c.title}" does not belong to any problem`);
    else if (c.status !== 'pass') wrong.push(`"${c.title}" fails with the change`);
  }
  const missing = problems.flatMap(({ kind }, i) => {
    // Missing tests cannot be proven by another test: the review shows them.
    if (!own[i].length) return kind === 'tests' ? [] : [`problem ${i + 1}: no proof`];
    return own[i].filter((c) => c.status !== 'fail').map((c) => `problem ${i + 1}: "${c.title}" passes with the change`);
  });
  return [...missing, ...wrong];
}

/** The review as a file, for the saved copy. */
export function toMarkdown({ title, change, marks, result }) {
  const where = (m) => { const r = change.find((f) => f.path === m.file).rows[m.row]; return `${m.file}:${r.new ?? `${r.old} (removed)`}`; };
  const out = [`# Review: ${title}`, '', ...marks.flatMap((m) => [`## ${where(m)} (${m.severity})`, '', m.text, ''])];
  if (!marks.length) out.push('No comments.', '');
  if (result) {
    out.push('## Comparison', '', `${result.found} of ${result.total} problems found. Comments out of place: ${result.outOfPlace}.`, '',
      ...result.problems.map((p) => `- ${p.marks.length ? 'Found' : 'Missed'}: ${p.title} (${p.severity})`), '');
  }
  return out.join('\n');
}
