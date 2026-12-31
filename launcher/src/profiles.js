const fail = (message) => Object.assign(new Error(message), { code: 400 });

export const DURATIONS = [45, 60, 90];
const MOST = 3;
/** Below this part of the time, another exercise is added if one fits. */
const ENOUGH = 0.75;

/**
 * What each profile can ask for. A name is a whole lab (lab-06), one exercise (lab-03/T4)
 * or a lab in one language (lab-10:python). A profile with several technologies lets you choose.
 */
export const PROFILES = [
  { id: 'java', label: 'Java backend', stacks: [
    { id: 'java', label: 'Java', exercises: ['lab-01', 'lab-02', 'lab-03/T4', 'lab-03/T5', 'lab-03/T6', 'lab-04/E1', 'lab-04/I2', 'lab-12/E1'] },
  ] },
  { id: 'fullstack', label: 'Full-stack', stacks: [
    { id: 'react', label: 'React and Java', exercises: ['lab-03'] },
    { id: 'angular', label: 'Angular and Java', exercises: ['lab-04'] },
    { id: 'vue', label: 'Vue and PHP', exercises: ['lab-05'] },
  ] },
  { id: 'frontend', label: 'Frontend', stacks: [
    { id: 'react', label: 'React', exercises: ['lab-03/T1', 'lab-03/T2', 'lab-03/T3'] },
    { id: 'angular', label: 'Angular', exercises: ['lab-04/E2', 'lab-04/I1', 'lab-09/I1'] },
    { id: 'vue', label: 'Vue', exercises: ['lab-05/E1', 'lab-05/E2', 'lab-09/E1', 'lab-09/A1'] },
  ] },
  { id: 'python', label: 'Python and data', stacks: [
    { id: 'python', label: 'Python', exercises: ['lab-06', 'lab-07', 'lab-12/I1', 'lab-14/A1'] },
  ] },
  { id: 'algorithms', label: 'Algorithms', stacks: [
    { id: 'python', label: 'Python', exercises: ['lab-10:python'] },
    { id: 'java', label: 'Java', exercises: ['lab-10:java'] },
  ] },
  { id: 'devops', label: 'DevOps', stacks: [{ id: 'devops', label: 'DevOps', exercises: ['lab-08'] }] },
  { id: 'node', label: 'Node.js', stacks: [{ id: 'node', label: 'Node.js', exercises: ['lab-13', 'lab-12/I2', 'lab-14/I1'] }] },
  { id: 'dotnet', label: 'C# and .NET', stacks: [{ id: 'dotnet', label: 'C#', exercises: ['lab-15'] }] },
  { id: 'sql', label: 'SQL', stacks: [{ id: 'sql', label: 'SQL', exercises: ['lab-11', 'lab-10:sql'] }] },
];

/** Exercises of a profile that fit in the time, without the ones already done unless they are asked for. */
export function pool(labs, { profile, stack = '', minutes, done, repeat = false }) {
  const chosen = PROFILES.find((p) => p.id === profile);
  if (!chosen) throw fail('Unknown profile');
  if (!DURATIONS.includes(minutes)) throw fail(`The time must be ${DURATIONS.join(', ')} minutes`);
  const stacks = chosen.stacks.filter((s) => !stack || s.id === stack);
  if (!stacks.length) throw fail('Unknown technology');
  const found = new Map();
  for (const name of stacks.flatMap((s) => s.exercises)) {
    const [where, language] = name.split(':');
    for (const e of labs.flatMap((l) => l.exercises)) {
      if (e.key !== where && !e.key.startsWith(`${where}/`)) continue;
      // The report of an interview is about tests, and a review has none.
      if (e.review) continue;
      if (!e.playable || e.minutes > minutes || (!repeat && done.has(e.key))) continue;
      const variants = e.variants.map((v) => v.id).filter((v) => !language || v === language);
      if (!variants.length) continue;
      const known = found.get(e.key)?.variants ?? [];
      found.set(e.key, { key: e.key, minutes: e.minutes, variants: [...new Set([...known, ...variants])] });
    }
  }
  return [...found.values()];
}

/** One exercise at random and, while there is time to fill, others that fit in the rest. */
export function pick(list, minutes, random = Math.random) {
  const any = (options) => options[Math.floor(random() * options.length)];
  const chosen = [];
  let left = minutes;
  while (chosen.length < MOST && minutes - left < minutes * ENOUGH) {
    const next = any(list.filter((e) => e.minutes <= left && !chosen.some((c) => c.key === e.key)));
    if (!next) break;
    chosen.push({ key: next.key, minutes: next.minutes, variant: any(next.variants) });
    left -= next.minutes;
  }
  return chosen;
}

/** What the menu offers: how many exercises are left for each choice, without saying which. */
export function options(labs, done) {
  const count = (query) => {
    const fresh = pool(labs, { ...query, done });
    return { fresh: fresh.length, total: pool(labs, { ...query, done, repeat: true }).length, minutes: fresh.reduce((n, e) => n + e.minutes, 0) };
  };
  return PROFILES.map((p) => ({
    id: p.id, label: p.label, stacks: p.stacks.length > 1 ? p.stacks.map(({ id, label }) => ({ id, label })) : [],
    counts: Object.fromEntries(['', ...p.stacks.map((s) => s.id)].map((stack) =>
      [stack, Object.fromEntries(DURATIONS.map((minutes) => [minutes, count({ profile: p.id, stack, minutes })]))])),
  }));
}
