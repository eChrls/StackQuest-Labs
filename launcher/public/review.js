/** What a code review adds to the page of an exercise: the change next to the editor, its comments and the comparison. */
const LEVELS = [['blocking', 'Blocking', 'It cannot be merged like this'], ['important', 'Important', 'It should be fixed'], ['minor', 'Minor', 'It would be better']];
const NAME = Object.fromEntries(LEVELS.map(([key, name]) => [key, name]));
const SIGN = { '+': 'added', '-': 'removed', ' ': '' };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function reviewPage({ $, el, ask, toast, show, act, view }) {
  const keyOf = ({ file, row }) => `${file}:${row}`;
  /** Rows of the table by place, in the order of the change. */
  let rows = new Map();
  let current = null;
  /** The comment being written: only one at a time. */
  let form = null;
  const review = () => view().review;
  const open = () => !review().result;
  const markAt = (key) => review().marks.find((m) => keyOf(m) === key);

  function look(changes) {
    $('#changes').hidden = !changes;
    $('.desk').classList.toggle('on-changes', changes);
    $('#show-changes').setAttribute('aria-pressed', String(changes));
    $('#show-project').setAttribute('aria-pressed', String(!changes));
  }
  const watching = () => !$('#changes').hidden;

  function select(key, { focus = true } = {}) {
    if (!rows.has(key)) return;
    if (current) rows.get(current)?.setAttribute('tabindex', '-1');
    current = key;
    const row = rows.get(key);
    row.tabIndex = 0;
    if (focus) { row.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); }
  }
  function move(step) {
    const keys = [...rows.keys()];
    select(keys[Math.min(Math.max(keys.indexOf(current) + step, 0), keys.length - 1)]);
  }

  function closeForm() {
    const { key, node } = form;
    form = null;
    node.remove();
    select(key);
  }
  async function saveForm() {
    const { key, at, node } = form;
    const text = node.querySelector('textarea').value;
    if (!text.trim()) { toast('Write what is wrong.'); node.querySelector('textarea').focus(); return; }
    const severity = node.querySelector('input:checked').value;
    if (!await act('review-comment', { ...at, severity, text })) return;
    form = null;
    draw();
    select(key);
  }
  function comment(key) {
    if (!open()) return;
    if (form) {
      if (form.key !== key) toast('Save or cancel the comment you are writing first.');
      form.node.querySelector('textarea').focus();
      return;
    }
    select(key, { focus: false });
    const { file, row } = rows.get(key).dataset;
    const before = markAt(key);
    const text = el('textarea', { id: 'comment-text', rows: 3, maxLength: 2000, value: before?.text ?? '', placeholder: 'What happens, to whom, and how you would fix it' });
    const save = el('button', { type: 'button', className: 'primary', textContent: 'Save comment' });
    const cancel = el('button', { type: 'button', className: 'quiet', textContent: 'Cancel' });
    save.addEventListener('click', saveForm);
    cancel.addEventListener('click', closeForm);
    const box = el('div', { className: 'note' }, el('label', { htmlFor: 'comment-text', textContent: 'What is wrong here?' }), text,
      el('fieldset', { className: 'pills' }, el('legend', { textContent: 'How serious is it?' }), ...LEVELS.map(([value, name, title]) =>
        el('label', { title }, el('input', { type: 'radio', name: 'severity', value, checked: value === (before?.severity ?? 'important') }), el('span', { textContent: name })))),
      el('div', { className: 'actions' }, save, cancel, el('span', { className: 'keys', textContent: 'Ctrl+Enter saves, Escape cancels' })));
    const node = el('tr', { className: 'extra' }, el('td', { colSpan: 3 }, box));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeForm(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveForm(); }
      e.stopPropagation();
    });
    form = { key, at: { file, row: Number(row) }, node };
    rows.get(key).after(node);
    text.focus();
    node.scrollIntoView({ block: 'nearest' });
  }

  /** What the comparison says of each comment. */
  function verdicts() {
    const { result, marks } = review();
    const said = marks.map(() => ['Not on our list', 'other']);
    for (const p of result?.problems ?? []) for (const i of p.marks) said[i] = [`Found: ${p.title}`, 'pass'];
    for (const f of result?.fine ?? []) for (const i of f.marks) said[i] = [`This is right: ${f.title}`, 'fail'];
    return said;
  }
  function noteOf(mark, [verdict, className]) {
    const key = keyOf(mark);
    const parts = [el('p', { className: 'severity', textContent: `Your comment: ${NAME[mark.severity].toLowerCase()}` }), el('p', { className: 'words', textContent: mark.text })];
    if (!open()) return el('div', { className: 'note' }, el('p', { className: `said ${className}`, textContent: verdict }), ...parts);
    const edit = el('button', { type: 'button', className: 'quiet', textContent: 'Edit' });
    const drop = el('button', { type: 'button', className: 'quiet', textContent: 'Delete' });
    edit.addEventListener('click', () => comment(key));
    drop.addEventListener('click', async () => { if (await act('review-delete', { file: mark.file, row: mark.row }, drop)) select(key); });
    return el('div', { className: 'note' }, ...parts, el('div', { className: 'actions' }, edit, drop));
  }
  const extra = (...content) => el('tr', { className: 'extra' }, el('td', { colSpan: 3 }, ...content));

  function fileOf(f, said) {
    const { marks, result } = review();
    const body = [];
    f.rows.forEach((r, i) => {
      if (i && r.block !== f.rows[i - 1].block) body.push(el('tr', { className: 'gap' }, el('td', { colSpan: 3, textContent: 'Lines without changes' })));
      const key = keyOf({ file: f.path, row: i });
      const row = el('tr', { className: `line ${SIGN[r.type]}`, tabIndex: -1 },
        el('td', { className: 'n', textContent: r.old ?? '' }), el('td', { className: 'n', textContent: r.new ?? '' }),
        el('td', { className: 'code' }, el('span', { className: 'sign', textContent: r.type }), r.text || ' '));
      Object.assign(row.dataset, { file: f.path, row: i, key });
      rows.set(key, row);
      body.push(row);
      const index = marks.findIndex((m) => keyOf(m) === key);
      if (form?.key === key) body.push(form.node);
      if (index >= 0) body.push(extra(noteOf(marks[index], said[index])));
      for (const p of result?.problems ?? []) {
        if (!p.marks.length && p.place.file === f.path && p.place.last === i) body.push(extra(el('div', { className: 'note' }, el('p', { className: 'said fail', textContent: `Missed: ${p.title}` }), el('p', { textContent: `${NAME[p.severity]}. The explanation is in Result.` }))));
      }
    });
    const tag = { new: ' (new file)', deleted: ' (deleted)', changed: '' }[f.status];
    return el('section', { className: 'file' }, el('h2', {}, `${f.path}${tag} `, el('span', { textContent: `+${f.added} -${f.removed}` })),
      el('table', { role: 'grid', ariaLabel: `Change of ${f.path}` }, el('tbody', {}, ...body)));
  }

  function draw() {
    const box = $('#changes');
    const { files } = review();
    const { scrollTop } = box;
    const focused = box.contains(document.activeElement) ? document.activeElement : null;
    rows = new Map();
    const sections = files.map((f) => fileOf(f, verdicts()));
    const links = files.map((f, i) => {
      const b = el('button', { type: 'button', className: 'quiet', textContent: f.path });
      b.addEventListener('click', () => { sections[i].scrollIntoView(); select(keyOf({ file: f.path, row: 0 }), { focus: false }); rows.get(current).focus({ preventScroll: true }); });
      return b;
    });
    box.replaceChildren(
      el('p', { className: 'how', textContent: open() ? 'Click a line to comment on it. With the keyboard: the arrows move, Enter comments. If something is missing, comment where it should be.' : 'Your review is closed. The comparison is in Result.' }),
      el('nav', { className: 'files', ariaLabel: 'Files of the change' }, ...links), ...sections);
    if (!rows.has(current)) current = rows.keys().next().value;
    rows.get(current).tabIndex = 0;
    box.scrollTop = scrollTop;
    // The form is moved to the new table, and moving it takes the focus away.
    if (focused?.isConnected) focused.focus({ preventScroll: true });
  }

  function goTo({ file, first }) {
    look(true);
    select(keyOf({ file, row: first }), { focus: false });
    rows.get(current).scrollIntoView({ block: 'center' });
    rows.get(current).focus({ preventScroll: true });
  }

  function drawResult() {
    const { marks, result } = review();
    if (!result) {
      return $('#result').replaceChildren(el('p', { className: 'verdict', textContent: marks.length ? plural(marks.length, 'comment') : 'No comments yet' }),
        el('p', { textContent: 'When you press "Send review", the lines you marked are compared with the problems we know of, and everything is explained.' }),
        el('p', { textContent: 'A good review finds every blocking problem and most of the rest, with few comments on code that is right.' }));
    }
    const html = (text) => { const d = el('div', { className: 'prose' }); d.innerHTML = text; return d; };
    const words = (list) => list.map((i) => el('blockquote', {}, el('p', { className: 'words', textContent: marks[i].text }), el('p', { className: 'from', textContent: `You: ${NAME[marks[i].severity].toLowerCase()}` })));
    const see = (place) => { const b = el('button', { type: 'button', className: 'quiet', textContent: 'See it in the change' }); b.addEventListener('click', () => goTo(place)); return el('div', { className: 'actions' }, b); };
    const item = (label, className, title, ...content) => el('details', { className: 'step' }, el('summary', {}, el('span', { className, textContent: `${label}: ` }), title), ...content);
    const count = `${result.found} of ${result.total} problems found`;
    return $('#result').replaceChildren(
      el('p', { className: `verdict ${result.ok ? 'pass' : ''}`, textContent: result.ok ? `Good review: ${count}` : count }),
      el('ul', {}, ...[result.blockingMissed && `${plural(result.blockingMissed, 'blocking problem')} missed`, result.outOfPlace && `${plural(result.outOfPlace, 'comment')} out of place`].filter(Boolean).map((t) => el('li', { textContent: t }))),
      el('p', { textContent: marks.length ? 'Only the place of your comments is compared. Read your words next to each explanation: did you see the same problem, and as serious?' : 'You made no comments. Read each problem and look for it in the change before opening its explanation.' }),
      el('h3', { textContent: 'Problems of the change' }),
      ...result.problems.map((p) => item(p.marks.length ? 'Found' : 'Missed', p.marks.length ? 'pass' : 'fail', p.title,
        ...words(p.marks), el('p', { className: 'from', textContent: `${NAME[p.severity]}, ${p.kind}` }), html(p.text), see(p.place))),
      el('h3', { textContent: 'It looks wrong, and it is right' }),
      ...result.fine.map((f) => item(f.marks.length ? 'You commented' : 'You left it', f.marks.length ? 'fail' : 'pass', f.title, ...words(f.marks), html(f.text), see(f.place))),
      ...(result.other.length ? [el('h3', { textContent: 'Not on our list' }),
        el('p', { textContent: 'We know of no problem there. The list is not perfect: if your comment says what fails and with which data, it may be a good one.' }), ...words(result.other)] : []));
  }

  $('.desk').classList.add('reviewing');
  $('#review-bar').hidden = false;
  $('#test').hidden = true;
  $('#send').hidden = false;
  look(true);
  $('#show-changes').addEventListener('click', () => look(true));
  $('#show-project').addEventListener('click', () => { look(false); $('#editor').focus(); });
  $('#changes').addEventListener('click', (e) => {
    const row = e.target.closest('.line');
    // Selecting text to copy it is not a click on the line.
    if (row && getSelection().isCollapsed) { select(row.dataset.key, { focus: open() ? false : true }); comment(row.dataset.key); }
  });
  $('#changes').addEventListener('keydown', (e) => {
    if (!e.target.classList.contains('line') || e.ctrlKey || e.altKey || e.metaKey) return;
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 15, PageUp: -15, Home: -Infinity, End: Infinity }[e.key];
    if (step) move(step);
    else if (e.key === 'Enter') comment(e.target.dataset.key);
    else return;
    e.preventDefault();
  });
  $('#send').addEventListener('click', async () => {
    if (form) { toast('Save or cancel the comment you are writing first.'); look(true); form.node.querySelector('textarea').focus(); return; }
    const { marks } = review();
    if (!marks.length) { toast('Your review has no comments yet. Click a line of the change to write one.'); return; }
    if (await ask('Send the review?', `It has ${plural(marks.length, 'comment')}. You cannot change it afterwards: you will see the problems of this change and their explanation.`, [['yes', 'Send review']])
      && await act('review-send')) { show('result'); $('#tab-result').focus(); }
  });

  return {
    draw,
    drawResult,
    watching,
    /** The editor shows what the guide has just opened or changed in it. */
    project: () => look(false),
    focus: () => rows.get(current)?.focus(),
    update() {
      const { marks, result } = review();
      if (result && form) { form = null; }
      $('#send').hidden = Boolean(result);
      $('#comments').textContent = plural(marks.length, 'comment');
    },
    texts: {
      giveUp: 'You will see every problem of the change, compared with your comments so far, and the whole guide.',
      reset: 'Your comments, code, used hints and time are deleted. To keep them, save a copy first.',
      finish: 'Finishing deletes this session and its comments.',
      nothing: 'You have no comments yet: there is nothing to save.',
    },
  };
}
