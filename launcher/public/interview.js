const LEVELS = { easy: 'Easy', intermediate: 'Intermediate', advanced: 'Advanced', sql: 'SQL' };
const WARN_AT = [10, 5, 1];
/** If the editor never says that it is open, waiting for it must not block the interview. */
const EDITOR_LIMIT_MS = 45_000;
const clock = (ms) => `${String(Math.floor(ms / 60_000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What an interview changes in the page of an exercise. The server decides everything; here it is only drawn. */
export function interviewPage({ $, el, ask, toast, show, act, fullscreen, toggleApp, refresh, enter, leave, closeEditor }) {
  let view = null;
  let i = null;
  let resumes = null;
  let reading = false;
  let drawn = '';
  let warned = null;
  let editorSince = 0;
  let sending = false;

  async function call(step, body) {
    const res = await fetch(`/api/interviews/${i.id}/${step}`, { method: 'POST', body: body && JSON.stringify(body) })
      .catch(() => { throw new Error('StackQuest does not answer. If Docker has stopped, start it and then StackQuest: your code is kept.'); });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }
  /** One order at a time, and then the page as the server sees it. */
  async function send(step, body, button) {
    if (sending) return null;
    sending = true;
    if (button) button.disabled = true;
    try {
      const data = await call(step, body);
      if (data.session && data.session !== view.id && data.phase === 'questions') { location.replace(`/play/${data.session}`); return data; }
      if (!data.finished && !('saved' in data)) await refresh();
      return data;
    } catch (e) { toast(e.message); return null; } finally { sending = false; if (button?.isConnected) button.disabled = false; }
  }
  const button = (label, className, run) => {
    const b = el('button', { type: 'button', className, textContent: label });
    b.addEventListener('click', () => run(b));
    return b;
  };

  const waiting = () => !(i.editorOpen || (editorSince && Date.now() - editorSince > EDITOR_LIMIT_MS));
  /** Title, text and button of the cover, or nothing to leave the usual one. */
  function cover(editorReady) {
    editorSince = editorReady ? editorSince || Date.now() : 0;
    const next = i.index + 1;
    const texts = {
      preparing: () => ['Preparing your interview', `The clock has not started. ${i.progress ? 'This download is only for the first time with these tools.' : 'Each exercise opens and runs its tests once: it can take a few minutes.'}`, null],
      failed: () => ['It could not be prepared', i.error, 'Discard and go back'],
      ready: () => (waiting() ? ['Opening the editor', 'The clock has not started.', null]
        : ['Ready when you are', `${i.minutes} minutes for ${some(i.total, 'exercise')}. The task appears when the clock starts, and the clock does not stop if you close the page. There are no hints.`, 'Start the clock']),
      break: () => (waiting() ? [`Exercise ${i.index} submitted`, `The clock is stopped at ${clock(i.leftMs)}. Opening exercise ${next}.`, null]
        : [`Exercise ${i.index} submitted`, `The clock is stopped at ${clock(i.leftMs)}. It goes on when you start exercise ${next} of ${i.total}.`, `Start exercise ${next}`]),
      running: () => (view.status === 'stopped' ? ['Opening your exercise again', `The clock is running: ${clock(i.leftMs)} left. Your code is kept.`, 'Continue']
        : editorReady ? ['The clock is running', `${clock(i.leftMs)} left. Escape stays in the editor. To leave full screen, hold the key down.`, 'Enter'] : ['Opening the editor', `The clock is running: ${clock(i.leftMs)} left.`, null]),
      submitting: () => (i.error ? ['The final tests could not run', `Your code is kept. ${i.error}`, 'Try again']
        : [i.ended === 'time' ? 'Time is up' : 'Submitted', 'Your code is kept as it was. Its tests and the whole suite are running: it can take a few minutes.', null]),
      done: () => (view.status === 'stopped' ? ['Exercise paused', 'Your code and the report are kept.', 'Continue'] : null),
    };
    return texts[i.phase]?.();
  }

  /** The button of the cover. Returns true if there is nothing else to do. */
  async function pressed() {
    if (i.phase === 'failed') { if (await send('finish')) location.href = '/'; return true; }
    if (i.phase === 'submitting') { await send('retry', undefined, $('#enter')); return true; }
    if (i.phase === 'ready' || i.phase === 'break') {
      fullscreen();
      if (await send('begin', undefined, $('#enter'))) { show('statement'); enter(); }
      return true;
    }
    return false;
  }

  function questions() {
    const several = new Set(i.questions.map((q) => q.title)).size > 1;
    const items = i.questions.map((q, n) => {
      const li = el('li', {}, ...(several ? [el('p', { className: 'from', textContent: q.title })] : []));
      li.append(Object.assign(el('h3'), { innerHTML: q.question }));
      if (q.answer) li.append(Object.assign(el('div', { id: `answer-${n}`, tabIndex: -1 }), { innerHTML: q.answer }));
      else li.append(button('Show the answer', 'quiet', async (b) => { if (await send('answer', { question: n }, b)) $(`#answer-${n}`)?.focus(); }));
      return li;
    });
    return [el('h2', { textContent: 'Follow-up questions' }),
      el('p', { textContent: 'Answer each one out loud, as you would to the person interviewing you. Then compare. Nobody grades them.' }),
      el('ol', { className: 'questions' }, ...items), el('div', { className: 'actions' }, button('See the report', 'primary', (b) => send('report', undefined, b)))];
  }

  const outcome = (t) => (t.timedOut ? 'did not finish in time' : t.total ? `${t.passed} of ${t.total} pass` : 'could not run');
  /** A project that does not compile loses all its tests at once: the saved copy has the whole list. */
  const MOST = 12;
  const lines = (list) => (list.length ? [el('ul', {}, ...list.slice(0, MOST).map((x) => el('li', {}, ...[x].flat())),
    ...(list.length > MOST ? [el('li', { textContent: `and ${list.length - MOST} more` })] : []))] : []);
  const fact = (name, text, list = []) => [el('dt', { textContent: name }), el('dd', {}, text, ...lines(list))];
  const mark = (status, name) => [el('span', { className: status, textContent: { fail: 'Fails: ', broken: 'Broken: ', gone: 'Does not run: ' }[status] ?? '' }), name];

  function round(r, n) {
    const head = [el('h3', { textContent: `${n + 1}. ${r.title}` })];
    if (!r.opened) return el('section', { className: 'round' }, ...head, el('p', { className: 'from', textContent: 'You did not open this exercise.' }));
    const { compared } = r.suite;
    return el('section', { className: 'round' }, ...head, el('p', { className: 'from', textContent: `${r.variant}. ${LEVELS[r.level]} level.` }), el('dl', { className: 'facts' },
      ...fact('Time', `${clock(r.usedMs)}, ${r.ended === 'time' ? 'until time ran out' : 'submitted by you'}`),
      ...fact('Its tests', outcome(r.tests), r.tests.failed.map((t) => mark('fail', t))),
      ...(compared ? fact('Tests broken', `${compared.broken.length} of the ${compared.before} that passed at the start fail${compared.missing.length ? `, and ${compared.missing.length} no longer run` : ''}`, [...compared.broken.map((t) => mark('broken', t)), ...compared.missing.map((t) => mark('gone', t))])
        : fact('Tests broken', 'Unknown: a run of the whole suite gave no results')),
      ...fact('"Test" pressed', r.runs.length ? some(r.runs.length, 'time') : 'Never', r.runs.map((x) => `${clock(x.atMs)}: ${outcome(x)}`)),
      ...fact('Changes', r.changes.files.length ? `${some(r.changes.files.length, 'file')}, +${r.changes.added} -${r.changes.removed} lines` : 'No file was changed', r.changes.files.map((f) => `${f.file} +${f.added} -${f.removed}`)),
      ...(r.confirmed ? [] : fact('Note', 'The editor did not confirm its last save, so the last version saved was tested.'))),
    button('Open the guide next to my code', n === i.report.rounds.findIndex((x) => x.session === view.id) ? 'primary' : 'quiet', (b) => openGuide(r.session, b)));
  }
  function report() {
    return [el('h2', { textContent: 'Your interview' }),
      el('p', { textContent: `${i.report.profile}. ${clock(i.report.usedMs)} used of ${clock(i.report.minutes * 60_000)}.` }),
      ...i.report.rounds.map(round),
      el('div', { className: 'actions' }, button('Save copy', 'quiet', save), button('Finish', 'quiet', finish), el('a', { href: '/', className: 'quiet button', textContent: 'Back to the exercises' }))];
  }

  async function openGuide(session, b) {
    if (session !== view.id) { location.href = `/play/${session}#guide`; return; }
    if (view.status === 'stopped') { b.disabled = true; const ok = await act('resume'); b.disabled = false; if (!ok) return; }
    reading = true;
    enter();
    show('guide');
  }

  async function save() {
    const r = await send('save');
    if (r) toast(`Copy saved in ${view.attempts}/${r.saved}`);
    return r;
  }
  async function finish() {
    const answer = await ask('Finish the interview?', `Finishing deletes its code and its report. A saved copy stays in ${view.attempts}.`, [['drop', 'Finish without saving'], ['save', 'Save and finish']]);
    if (!answer || (answer === 'save' && !await save())) return;
    toggleApp(false);
    if (await send('finish')) location.href = '/';
  }

  $('#submit').addEventListener('click', async () => {
    const more = i.index + 1 < i.total;
    if (await ask('Submit this exercise?', `All the tests run on your code and you cannot come back to it.${more ? ` The clock stops until you start exercise ${i.index + 2}.` : ''}`, [['yes', 'Submit']])) await send('submit', undefined, $('#submit'));
  });
  $('#report').addEventListener('click', () => { reading = false; refresh().catch((e) => toast(e.message)); });
  $('#leave').addEventListener('click', () => send('end', undefined, $('#leave')));

  /** The exercise of this page is gone if it was never opened, but the interview goes on in another one. */
  async function elsewhere() {
    const open = await fetch('/api/interviews').then((r) => r.json()).then((d) => d.open, () => []);
    const same = open.find((x) => x.id === i.id);
    return same ? `/play/${same.session}` : '/';
  }

  const debriefing = () => i.phase === 'questions' || (i.phase === 'done' && !reading);

  return {
    cover, pressed, save, finish, debriefing, elsewhere,
    editable: () => ['ready', 'break', 'running', 'done'].includes(i.phase),

    /** Before the page is drawn with the new state. */
    update(next) {
      const before = i?.phase;
      view = next;
      i = next.interview;
      if (i.session && i.session !== view.id && i.phase !== 'done') { location.replace(`/play/${i.session}`); return; }
      if (resumes !== null && resumes !== view.resumes) closeEditor();
      resumes = view.resumes;
      if (before && before !== i.phase) {
        if (i.phase === 'questions') closeEditor();
        if (i.phase !== 'running') leave();
        if ($('#ask').open && before === 'running') $('#ask').close('');
      }
      if (i.phase === 'done' && !before && location.hash === '#guide') { reading = true; show('guide'); }
    },

    draw() {
      const { phase } = i;
      for (const id of ['hint', 'give-up', 'reset', 'tab-hints']) $(`#${id}`).hidden = true;
      $('#submit').hidden = phase !== 'running';
      for (const id of ['save', 'finish', 'report']) $(`#${id}`).hidden = phase !== 'done';
      $('#leave').hidden = phase !== 'break';
      $('#leave').textContent = 'End the interview here';
      if (phase === 'running' && i.total > 1) $('#title').textContent = `${i.index + 1} of ${i.total}: ${view.title}`;
      $('#debrief').hidden = !debriefing();
      if (!debriefing()) { drawn = ''; return; }
      // Drawn again only if something changed, to keep the focus and the scroll position.
      const now = JSON.stringify([phase, i.questions, i.report]);
      if (now === drawn) return;
      const first = !drawn.startsWith(`["${phase}"`);
      drawn = now;
      $('#debrief').replaceChildren(el('div', {}, ...(phase === 'done' ? report() : questions())));
      if (first) { $('#debrief').scrollTop = 0; $('#debrief').focus(); }
    },

    clock(since) {
      const left = i.phase === 'running' ? Math.max(0, i.leftMs - since) : i.leftMs;
      // Empty and not hidden: it keeps the buttons in their place.
      $('#clock').textContent = ['questions', 'done'].includes(i.phase) ? '' : clock(left);
      $('#clock').setAttribute('aria-label', 'Time left');
      $('#clock').classList.toggle('low', left <= 5 * 60_000);
      if (i.phase !== 'running') { warned = null; return; }
      const mark = WARN_AT.findLast((m) => left <= m * 60_000) ?? 0;
      if (warned !== null && mark && mark !== warned && left > 0) toast(`${some(mark, 'minute')} left`);
      warned = mark;
    },
  };
}
