import { interviewPage } from '/interview.js';
import { reviewPage } from '/review.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const id = location.pathname.split('/')[2];
const TABS = ['statement', 'result', 'hints', 'guide'];
const BULB = 'M8 1a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4V12c0-.8.4-1.5 1-2a5 5 0 0 0-3-9ZM6.2 15.2h3.6';

let view = null;
let seenAt = 0;
let editorReady = false;
let entered = false;
let busy = false;
let testing = false;
/** What changes when the exercise belongs to an interview. Null in learn mode. */
let interview = null;
/** What changes when the exercise is a code review. Null in the others. */
let review = null;

async function api(action, body) {
  const res = await fetch(`/api/sessions/${id}${action ? `/${action}` : ''}`, action ? { method: 'POST', body: body && JSON.stringify(body) } : {})
    .catch(() => { throw new Error('StackQuest does not answer. If Docker has stopped, start it and then StackQuest: your code is kept.'); });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 6000);
}

function show(tab) {
  for (const t of TABS) {
    $(`#${t}`).hidden = t !== tab;
    $(`#tab-${t}`).setAttribute('aria-selected', String(t === tab));
    $(`#tab-${t}`).tabIndex = t === tab ? 0 : -1;
  }
  panel(true);
}
function panel(open) {
  $('#panel').hidden = !open;
  $('.stage').classList.toggle('wide', !open);
  $('#toggle').textContent = open ? 'Hide panel' : 'Show panel';
  $('#toggle').setAttribute('aria-expanded', String(open));
}

/** Asks and returns the value of the pressed button, or '' if cancelled. */
function ask(title, text, options) {
  $('#ask-title').textContent = title;
  $('#ask-text').textContent = text;
  $('#ask-actions').replaceChildren(el('button', { value: '', className: 'quiet', textContent: 'Keep working' }),
    ...options.map(([value, label], i) => el('button', { value, textContent: label, className: i === options.length - 1 ? 'primary' : 'quiet' })));
  $('#ask').returnValue = '';
  $('#ask').showModal();
  return new Promise((r) => $('#ask').addEventListener('close', () => r($('#ask').returnValue), { once: true }));
}

async function fullscreen() {
  try {
    await document.documentElement.requestFullscreen();
    // Leaves Escape to the editor; holding it down exits full screen.
    await navigator.keyboard?.lock?.(['Escape']);
  } catch { /* the browser may refuse: it works in the window as well */ }
}

function drawClock() {
  if (!view) return;
  keepOut();
  if (interview) { interview.clock(Date.now() - seenAt); return; }
  const ms = view.elapsedMs + (view.status === 'running' ? Math.min(Date.now() - seenAt, 5000) : 0);
  const s = Math.floor(ms / 1000);
  const two = (n) => String(n).padStart(2, '0');
  $('#clock').textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

function drawBulbs(lit, total) {
  const before = $('#bulbs').querySelectorAll('.on').length;
  $('#bulbs').innerHTML = Array.from({ length: total }, (_, i) =>
    `<svg viewBox="0 0 16 17" class="bulb${i < lit ? ' on' : ''}${i >= before && i < lit && entered ? ' new' : ''}"><path d="${BULB}"/></svg>`).join('');
  $('#hint-label').textContent = lit < total ? `Hint ${lit + 1} of ${total}` : 'No more hints';
}

function drawResult() {
  if (review) { review.drawResult(); return; }
  const box = $('#result');
  if (view.testing) return box.replaceChildren(el('p', { className: 'verdict', textContent: 'Running the tests on your code' }));
  const t = view.lastTest;
  if (!t) return box.replaceChildren(el('p', { textContent: 'Press "Test" to run the tests of this exercise.' }));
  // Skipped tests belong to other exercises of the same file.
  const cases = t.cases.filter((c) => c.status !== 'skip');
  const passed = cases.filter((c) => c.status === 'pass').length;
  const verdict = t.ok ? 'Solved: all tests pass'
    : t.timedOut ? 'Your code did not finish in 3 minutes'
      : t.total ? `${passed} of ${cases.length} tests pass` : 'The tests could not run';
  const help = t.ok ? 'Before you finish, explain out loud what your solution does and what it costs.'
    : t.timedOut ? 'Look for a loop that never advances or an endless wait.'
      : t.total ? '' : 'This is usually a syntax or compilation error. Check the full output.';
  return box.replaceChildren(
    el('p', { className: `verdict ${t.ok ? 'pass' : 'fail'}`, textContent: verdict }),
    ...(help ? [el('p', { textContent: help })] : []),
    el('ul', { className: 'cases' }, ...cases.map((c) => el('li', {},
      el('span', { className: c.status, textContent: { pass: 'Pass: ', fail: 'Fail: ' }[c.status] }),
      c.title ?? c.name, ...(c.message ? [el('p', { textContent: c.message })] : [])))),
    el('details', { open: !t.total }, el('summary', { textContent: 'Full output' }), el('pre', { textContent: t.output || 'No output' })));
}

function drawHints() {
  $('#hints').replaceChildren(view.hints.length
    ? el('ol', { className: 'clues' }, ...view.hints.map((h) => el('li', { textContent: h.text })))
    : el('p', { textContent: `There are ${view.hintsTotal} hints, from vague to concrete. Each one also appears as a comment next to the code.` }));
}

function drawGuide() {
  $('#tab-guide').hidden = !view.guide;
  if (!view.guide) return;
  const button = (label, action, body, className) => {
    const b = el('button', { type: 'button', className, textContent: label });
    b.addEventListener('click', () => { review?.project(); act(action, body, b); });
    return b;
  };
  const steps = view.guide.steps.map((s, i) => {
    const text = el('div'); text.innerHTML = s.text;
    const n = i + 1;
    return el('details', { className: 'step', open: n === Math.max(view.guide.applied, 1) },
      el('summary', { textContent: `Step ${n}: ${s.title}${view.guide.applied === n ? ' (applied)' : ''}` }), text,
      el('div', { className: 'actions' }, button('Compare with my code', 'show-step', { step: n }, 'quiet'), button('Apply this step', 'apply-step', { step: n }, 'primary')));
  });
  const intro = el('div'); intro.innerHTML = view.guide.intro;
  const outro = el('div'); outro.innerHTML = view.guide.outro;
  $('#guide').replaceChildren(intro, ...steps, el('div', { className: 'actions' }, button('Back to my version', 'restore-mine', undefined, 'quiet')), outro);
}

let appOpen = false;
let appHost = null;
let appLoaded = null;
let appReachable = null;
let appTimer;

function appNote(title, text, output) {
  $('#app-note').hidden = !title;
  if (!title) return;
  $('#app-note').replaceChildren(el('p', { className: 'verdict', textContent: title }), el('p', { textContent: text }), ...(output ? [el('pre', { textContent: output })] : []));
}

const appUrl = () => `http://${appHost}:${location.port}/`;
let appLoading = false;
let appGiveUp;
/** The application answers long before its page is drawn: until then the frame would be blank. */
function loadApp() {
  appLoading = true;
  $('#app-state').textContent = 'Loading';
  $('#app-frame').hidden = false;
  if (!$('#app-frame').src) {
    $('#app-frame').classList.add('loading');
    appNote('Loading the page', 'The application is running. Its first page takes a few seconds.');
  }
  $('#app-frame').src = appUrl();
  // A page that never finishes loading may still be worth seeing.
  clearTimeout(appGiveUp);
  appGiveUp = setTimeout(appShown, 20_000);
}
function appShown() {
  if (!appLoading) return;
  appLoading = false;
  clearTimeout(appGiveUp);
  $('#app-frame').classList.remove('loading');
  appNote('');
  $('#app-state').textContent = 'Running';
}
$('#app-frame').addEventListener('load', appShown);

/** The application has an address of its own so that its code cannot touch StackQuest. Not every browser resolves it. */
async function reachable() {
  if (appReachable === null) appReachable = await fetch(appUrl(), { mode: 'no-cors', cache: 'no-store' }).then(() => true, () => false);
  const result = appReachable;
  if (!result) appReachable = null;
  return result;
}

async function drawApp() {
  const status = await api('app');
  if (!appOpen) return;
  appHost = status.host;
  $('#app-tab').href = appUrl();
  const broken = status.processes.find((p) => p.state === 'failed');
  $('#app-state').textContent = { starting: 'Starting', ready: appLoading ? 'Loading' : 'Running', failed: 'Stopped' }[status.state];
  if (broken) return appNote(`The ${broken.name} has stopped`, 'It starts again when you save a change.', broken.log.trim());
  if (status.state === 'starting') return appNote(appLoaded ? '' : 'Starting the application', 'It takes a few seconds. The view opens on its own.');
  if (status.generation === appLoaded) return appLoading ? null : appNote('');
  if (!await reachable()) {
    $('#app-frame').hidden = true;
    return appNote('This browser cannot open the application', `It does not find ${appHost}, an address of this computer. Open StackQuest in Chrome, Edge or Firefox. A VPN, proxy or DNS filter can also block it: allow *.localhost there.`);
  }
  if (appLoaded) appNote('');
  appLoaded = status.generation;
  return loadApp();
}

async function pollApp() {
  try { if (view.status === 'running') await drawApp(); } catch (e) { if (appOpen) $('#app-state').textContent = e.message; }
  if (appOpen) appTimer = setTimeout(pollApp, 1000);
}

function toggleApp(open) {
  appOpen = open;
  $('#app').hidden = !open;
  $('.stage').classList.toggle('with-app', open);
  $('#view-app').textContent = open ? 'Hide app' : 'View app';
  $('#view-app').setAttribute('aria-expanded', String(open));
  clearTimeout(appTimer);
  // On a normal laptop three columns do not fit.
  if (open && innerWidth < 1600) panel(false);
  if (open) pollApp();
}

const DRAWN = {};
/** Redraws a block only if its data has changed, to keep the scroll position. */
function when(name, data, draw) {
  const now = JSON.stringify(data);
  if (DRAWN[name] !== now) { DRAWN[name] = now; draw(); }
}

function drawProgress(p) {
  $('#progress').hidden = !p;
  if (!p) return;
  const known = p.total > 0;
  if (known) { $('#progress-bar').max = p.total; $('#progress-bar').value = p.done; } else $('#progress-bar').removeAttribute('value');
  $('#progress-label').textContent = p.label;
  const mb = (n) => Math.round(n / 1e6);
  $('#progress-amount').textContent = !known ? '' : p.unit === 'bytes' ? `${mb(p.done)} of ${mb(p.total)} MB` : `step ${p.done} of ${p.total}`;
}

function drawCover() {
  $('#cover').hidden = view.status === 'running' && entered;
  $('#tools').hidden = view.status !== 'running' || !entered;
  if (review) $('.stage').inert = !entered;
  if (interview) { $('.stage').inert = !entered; $('#cover').hidden ||= interview.debriefing(); }
  if ($('#cover').hidden) return;
  const [title, text, action] = interview?.cover(editorReady) ?? {
    preparing: ['Preparing the exercise', view.progress ? 'Only the first time with these tools. After that, seconds.' : 'It takes a few seconds.', null],
    failed: ['It could not be prepared', view.error, 'Try again'],
    stopped: ['Exercise paused', 'Your code, hints and time are saved.', 'Continue'],
    running: editorReady ? ['All set', 'Escape stays in the editor. To leave full screen, hold the key down.', 'Enter'] : ['Opening the editor', 'It takes a few seconds.', null],
  }[view.status];
  $('#cover-title').textContent = title;
  $('#cover-text').textContent = text ?? '';
  $('#enter').hidden = !action;
  if (action) $('#enter').textContent = action;
  const { progress, log } = view.interview ?? view;
  const preparing = (view.interview?.phase ?? view.status) === 'preparing';
  drawProgress(preparing ? progress : null);
  $('#log').replaceChildren(...(preparing ? log : []).map((l) => el('li', { textContent: l.slice(0, 160) })));
}

function render(next) {
  view = { ...next, testing: testing || next.testing };
  seenAt = Date.now();
  if (view.interview) (interview ??= interviewPage(page)).update(view);
  if (view.review) { review ??= reviewPage({ $, el, ask, toast, show, act, view: () => view }); review.update(); when('review', view.review, review.draw); }
  document.title = `${view.title} - StackQuest`;
  $('#title').textContent = view.title;
  when('statement', view.statement, () => { $('#statement').innerHTML = view.statement; });
  when('result', [view.lastTest, view.testing, view.review], drawResult);
  when('hints', view.hints, () => { drawHints(); drawBulbs(view.hints.length, view.hintsTotal); });
  when('guide', view.guide, drawGuide);
  $('#test').disabled = view.testing;
  $('#test').textContent = view.testing ? 'Testing' : 'Test';
  $('#hint').disabled = view.hints.length >= view.hintsTotal;
  $('#give-up').hidden = Boolean(view.guide);
  $('#view-app').hidden = !view.hasApp;
  interview?.draw();
  drawCover();
  drawClock();
}

async function openEditor() {
  if (editorReady) return;
  const url = `/edit/${id}/`;
  for (let i = 0; i < 90; i += 1) {
    if ((await fetch(url).catch(() => null))?.ok) break;
    await new Promise((r) => setTimeout(r, 700));
  }
  const file = `vscode-remote://${location.host}/workspace/${view.open}`;
  $('#editor').src = `${url}?${new URLSearchParams({ folder: '/workspace', payload: JSON.stringify([['openFile', file]]) })}`;
  editorReady = true;
  drawCover();
}

async function act(action, body, button) {
  if (busy) { toast(testing ? 'Wait for the tests to finish.' : 'Wait for the previous action to finish.'); return null; }
  busy = true;
  testing = action === 'test';
  if (button) button.disabled = true;
  if (testing) render(view);
  try {
    const next = await api(action, body);
    testing = false;
    if (next.id) render(next);
    return next;
  } catch (e) { toast(e.message); return null; } finally { busy = false; testing = false; if (button?.isConnected) button.disabled = false; if (view) render({ ...view, testing: false }); }
}

/**
 * The editor takes the focus while it loads behind the cover, `inert` or not. The keys would then
 * change code that nobody sees, and Tab would never reach the button that starts the clock.
 */
function keepOut() {
  if (document.activeElement !== $('#editor')) return;
  if (review?.watching() && entered) (lastFocus?.isConnected ? lastFocus : document.body).focus();
  // An interview does not start by pressing a key by accident.
  if (!entered && !$('#cover').hidden) (interview || $('#enter').hidden ? $('#cover') : $('#enter')).focus();
}
window.addEventListener('blur', () => setTimeout(keepOut));
/** Where to go back when the editor, hidden behind the change of a review, takes the focus. */
let lastFocus = null;
document.addEventListener('focusin', (e) => { if (e.target !== $('#editor')) lastFocus = e.target; });
const focusWork = () => (review?.watching() ? review.focus() : $('#editor').focus());

/** What the interview needs from this page. */
const page = {
  $, el, ask, toast, show, act, fullscreen, toggleApp, render: (next) => render(next), refresh: async () => render(await api('')),
  enter() { entered = true; render(view); $('#editor').focus(); },
  leave() { entered = false; if (appOpen) toggleApp(false); },
  /** The editor has to load again: its container is another one, or its connection was cut. */
  closeEditor() { editorReady = false; $('#editor').src = 'about:blank'; },
};

$('#enter').addEventListener('click', async () => {
  if (interview && await interview.pressed()) return;
  if (view.status === 'failed') {
    try {
      const res = await fetch('/api/sessions', { method: 'POST', body: JSON.stringify({ exercise: view.exercise, variant: view.variantId }) });
      const next = await res.json();
      if (!res.ok) throw new Error(next.error);
      await api('finish');
      location.replace(`/play/${next.id}`);
    } catch (e) { toast(e.message); }
    return;
  }
  fullscreen();
  if (view.status === 'stopped') { editorReady = false; $('#enter').disabled = true; await act('resume'); $('#enter').disabled = false; await openEditor(); }
  entered = true;
  render(view);
  focusWork();
});
$('#test').addEventListener('click', async () => {
  if (!busy) show('result');
  await act('test');
});
$('#hint').addEventListener('click', async () => { if (await act('hint')) show('hints'); });
$('#give-up').addEventListener('click', async () => {
  if (await ask('See the explained solution?', review?.texts.giveUp ?? 'You will see the whole guide and can apply each step. Your version is kept and you can go back to it.', [['yes', 'Give up']])) {
    if (await act('give-up')) { show(review ? 'result' : 'guide'); if (review) $('#tab-result').focus(); }
  }
});
async function save() {
  const r = await act('save');
  if (r) toast(r.saved ? `Copy saved in ${view.attempts}/${r.saved}` : review?.texts.nothing ?? 'You have not changed anything yet: there is nothing to save.');
  return r;
}
$('#save').addEventListener('click', () => (interview ? interview.save() : save()));
$('#reset').addEventListener('click', async () => {
  if (await ask('Start over?', review?.texts.reset ?? 'Your code, used hints and time are deleted. To keep your code, save a copy first.', [['yes', 'Start over']])) {
    if (await act('reset')) { show('statement'); toast('Exercise restarted'); }
  }
});
$('#finish').addEventListener('click', async () => {
  if (interview) { interview.finish(); return; }
  const answer = await ask('Finish the exercise?', `${review?.texts.finish ?? 'Finishing deletes the code of this session.'} A saved copy stays in ${view.attempts}.`,
    [['drop', 'Finish without saving'], ['save', 'Save and finish']]);
  if (!answer || (answer === 'save' && !await save())) return;
  // Otherwise the view asks for an application that is being deleted.
  toggleApp(false);
  if (await act('finish')) location.href = '/';
});
$('#view-app').addEventListener('click', () => toggleApp(!appOpen));
$('#app-reload').addEventListener('click', () => { if (appLoaded) loadApp(); });
$('#toggle').addEventListener('click', () => panel($('#panel').hidden));
$('#full').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : fullscreen()));
document.addEventListener('fullscreenchange', () => { $('#full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
for (const t of TABS) $(`#tab-${t}`).addEventListener('click', () => show(t));
$('[role=tablist]').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const open = TABS.filter((t) => !$(`#tab-${t}`).hidden);
  const next = open[(open.indexOf(document.activeElement.id.slice(4)) + step + open.length) % open.length];
  show(next);
  $(`#tab-${next}`).focus();
});

let opening = false;
async function poll() {
  try {
    const next = await api('');
    if (!busy || (testing && next.testing)) render(next);
    if (view.status === 'preparing') { setTimeout(poll, 700); return; }
    if (view.status === 'running' && !editorReady && !opening && (interview?.editable() ?? true)) { opening = true; await openEditor(); opening = false; }
    if (view.status === 'stopped') { entered = false; drawCover(); }
  } catch (e) {
    opening = false;
    // The launcher has restarted: requesting the page renews the permission.
    if (e.status === 403) await fetch(location.pathname).catch(() => {});
    else if (e.status === 404) { location.replace(await interview?.elsewhere() ?? '/'); return; }
    else toast(e.message);
  }
  setTimeout(poll, 2000);
}
show('statement');
setInterval(drawClock, 500);
poll();
