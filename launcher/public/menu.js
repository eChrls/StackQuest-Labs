import { interviewMenu } from '/interview-menu.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const LEVELS = { easy: 'Easy', intermediate: 'Intermediate', advanced: 'Advanced', sql: 'SQL' };
const REPO = 'https://github.com/eChrls/StackQuest-Labs/tree/main';

async function api(route, method = 'GET', body) {
  const res = await fetch(`/api/${route}`, { method, body: body && JSON.stringify(body) })
    .catch(() => { throw new Error('StackQuest does not answer. Check that Docker is running and start StackQuest again.'); });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const minutes = (ms) => { const m = Math.round(ms / 60_000); return m < 1 ? 'less than 1 min' : `${m} min`; };

let labs = [];
let chosen = null;

function tile(lab, e) {
  const label = [el('b', { textContent: e.id }), el('span', { textContent: e.title })];
  if (!e.playable) return el('a', { className: 'level', href: `${REPO}/${lab.dir}`, target: '_blank', rel: 'noopener', title: 'No web version yet: opens its guide on GitHub' }, ...label);
  const b = el('button', { className: 'level', type: 'button' }, ...label);
  b.addEventListener('click', () => choose(lab, e));
  return b;
}

function draw() {
  const f = new FormData($('#filters'));
  const level = f.get('level'); const language = f.get('language');
  const fits = (e) => (!level || e.level === level) && (!f.get('playable') || e.playable) && (!language || e.variants.some((v) => v.label === language));
  let shown = 0;
  $('#board').replaceChildren(...labs.flatMap((lab) => {
    const list = lab.exercises.filter(fits);
    shown += list.length;
    if (!list.length) return [];
    const columns = Object.entries(LEVELS).map(([key, name]) => {
      const own = list.filter((e) => e.level === key);
      if (!own.length) return key === 'sql' ? null : el('div');
      return el('div', { className: key }, el('h3', { textContent: name }), el('ul', {}, ...own.map((e) => el('li', {}, tile(lab, e)))));
    }).filter(Boolean);
    return [el('section', { className: 'lab' }, el('h2', { textContent: lab.title }), ...columns)];
  }));
  const ready = labs.flatMap((l) => l.exercises).filter((e) => e.playable).length;
  const all = labs.flatMap((l) => l.exercises).length;
  $('#playable').hidden = ready === all;
  $('#message').textContent = shown
    ? ready === all ? `${shown} ${shown === 1 ? 'exercise' : 'exercises'}` : `${ready} exercises can be played in the browser (in blue). The rest open their guide on GitHub.`
    : 'No exercise matches. Try another level or language.';
}

function choose(lab, e) {
  chosen = e;
  $('#start-title').textContent = e.title;
  $('#start-info').textContent = `${lab.title}. ${LEVELS[e.level]} level, about ${e.minutes} minutes.`;
  $('#start-error').textContent = '';
  $('#variants').hidden = e.variants.length < 2;
  $('#variants').replaceChildren(el('legend', { textContent: 'Language' }), ...e.variants.map((v, i) =>
    el('label', {}, el('input', { type: 'radio', name: 'variant', value: v.id, checked: i === 0 }), el('span', { textContent: v.label }))));
  $('#start').showModal();
  $('#go').focus();
}

$('#go').addEventListener('click', async () => {
  $('#go').disabled = true;
  try {
    const { id } = await api('sessions', 'POST', { exercise: chosen.key, variant: document.querySelector('[name=variant]:checked').value });
    location.href = `/play/${id}`;
  } catch (e) { $('#start-error').textContent = e.message; $('#go').disabled = false; }
});

const interviews = interviewMenu({ $, el, api, changed: () => drawSessions() });

async function drawSessions() {
  const list = await api('sessions');
  const open = await interviews.open();
  $('#saved').hidden = !list.length && !open.length;
  $('#sessions').replaceChildren(...open, ...list.map((s) => {
    const drop = el('button', { className: 'quiet', type: 'button', textContent: 'Discard' });
    drop.addEventListener('click', async () => {
      if (!confirm(`Your code for "${s.title}" will be deleted. Discard it?`)) return;
      drop.disabled = true;
      await api(`sessions/${s.id}/finish`, 'POST').catch((e) => { $('#message').textContent = e.message; });
      drawSessions();
    });
    const state = s.status === 'failed' ? 'Could not be prepared' : s.status === 'preparing' ? 'Being prepared' : minutes(s.elapsedMs);
    return el('li', {}, el('b', { textContent: s.title }), el('span', { textContent: `${s.variant}, ${state}` }),
      el('a', { className: 'button primary', href: `/play/${s.id}`, textContent: s.status === 'failed' ? 'See why' : 'Continue' }), drop);
  }));
}

$('#filters').addEventListener('change', draw);
try {
  ({ labs } = await api('catalog'));
  const languages = new Set(labs.flatMap((l) => l.exercises.flatMap((e) => e.variants.map((v) => v.label))));
  $('[name=language]').append(...[...languages].sort().map((x) => el('option', { value: x, textContent: x })));
  draw();
  await drawSessions();
} catch (e) { $('#message').textContent = `The catalogue could not be loaded: ${e.message}`; }
