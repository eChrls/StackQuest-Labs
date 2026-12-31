const LEVELS = { easy: 'Easy', intermediate: 'Intermediate', advanced: 'Advanced', sql: 'SQL' };

/** What the change did to the tests that passed at the start. Null if one of the runs gave no results. */
export function compare(before, after) {
  if (!before?.total || !after?.total) return null;
  const passed = before.cases.filter((c) => c.status === 'pass').map((c) => c.name);
  const now = new Map(after.cases.map((c) => [c.name, c.status]));
  return { before: passed.length, broken: passed.filter((n) => now.get(n) === 'fail'), missing: passed.filter((n) => !['pass', 'fail'].includes(now.get(n))) };
}

/** Questions of a guide, each with its answer: "- **Question?** Answer". */
export function followUps(outro) {
  const section = /^## Follow-up questions\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(outro)?.[1] ?? '';
  return section.split(/^(?=- )/m).map((item) => /^- \*\*([\s\S]+?)\*\*\s*([\s\S]+)$/.exec(item.trim())).filter(Boolean)
    .map(([, question, answer]) => ({ question, answer }));
}

/** Up to `most` questions, taking turns between the exercises, in the order of the interview. */
export function share(lists, most) {
  const chosen = [];
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i += 1) {
    lists.forEach((list, round) => { if (list[i] && chosen.length < most) chosen.push({ round, ...list[i] }); });
  }
  return chosen.sort((a, b) => a.round - b.round);
}

export const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const list = (items) => items.map((x) => `  - ${x}`);
const ENDED = { submitted: 'Submitted', time: 'Time ran out' };
const outcome = (r) => (r.error ? `could not run: ${r.error}` : r.timedOut ? 'did not finish in time' : r.total ? `${r.passed} of ${r.total} pass` : 'could not run');

function section(r, number) {
  const title = `## ${number}. ${r.title}`;
  if (!r.opened) return [title, '', 'This exercise was not opened.', ''];
  const { compared } = r.suite;
  return [title, '', `${r.variant}. Level: ${LEVELS[r.level] ?? r.level}.`, '',
    `- **How it ended:** ${ENDED[r.ended]} after ${clock(r.usedMs)}`,
    `- **Tests of the exercise:** ${outcome(r.tests)}`,
    ...list(r.tests.failed.map((n) => `Fails: ${n}`)),
    ...(compared ? [`- **Tests broken:** ${compared.broken.length} of the ${compared.before} that passed at the start fail${compared.missing.length ? `, and ${compared.missing.length} no longer run` : ''}`,
      ...list(compared.broken.map((n) => `Broken: ${n}`)), ...list(compared.missing.map((n) => `Does not run: ${n}`))]
      : ['- **Tests broken:** could not be compared, because a run of the whole suite gave no results']),
    `- **Times "Test" was pressed:** ${r.runs.length || 'never'}`,
    ...list(r.runs.map((x) => `${clock(x.atMs)}: ${outcome(x)}`)),
    r.changes.files.length ? `- **Changes:** ${r.changes.files.length} ${r.changes.files.length === 1 ? 'file' : 'files'}, +${r.changes.added} -${r.changes.removed} lines` : '- **Changes:** no file was changed',
    ...list(r.changes.files.map((f) => `\`${f.file}\` +${f.added} -${f.removed}`)),
    ...(r.confirmed ? [] : ['- The editor did not confirm its last save, so the last version saved was tested.']), ''];
}

/** The report as a file to keep. */
export function toMarkdown(report) {
  return [`# Interview: ${report.profile}`, '',
    `- **Date:** ${new Date(report.startedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    `- **Time used:** ${clock(report.usedMs)} of ${clock(report.minutes * 60_000)}`, '',
    ...report.rounds.flatMap((r, i) => section(r, i + 1))].join('\n');
}
