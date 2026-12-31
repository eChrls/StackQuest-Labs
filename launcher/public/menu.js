const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const LEVELS = { easy: 'Fácil', intermediate: 'Intermedio', advanced: 'Avanzado', sql: 'SQL' };
const REPO = 'https://github.com/eChrls/StackQuest-Labs/tree/main';

async function api(route, method = 'GET', body) {
  const res = await fetch(`/api/${route}`, { method, body: body && JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const minutes = (ms) => { const m = Math.round(ms / 60_000); return m < 1 ? 'menos de 1 min' : `${m} min`; };

let labs = [];
let chosen = null;

function tile(lab, e) {
  const label = [el('b', { textContent: e.id }), el('span', { textContent: e.title })];
  if (!e.playable) return el('a', { className: 'level', href: `${REPO}/${lab.dir}`, target: '_blank', rel: 'noopener', title: 'Aún sin versión web: se abre su guía en GitHub' }, ...label);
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
  $('#message').textContent = shown
    ? `${ready} ejercicios se juegan ya en la web (en azul). El resto abre su guía en GitHub.`
    : 'Ningún ejercicio coincide. Prueba con otro nivel o lenguaje.';
}

function choose(lab, e) {
  chosen = e;
  $('#start-title').textContent = e.title;
  $('#start-info').textContent = `${lab.title}. Nivel ${LEVELS[e.level].toLowerCase()}, unos ${e.minutes} minutos.`;
  $('#start-error').textContent = '';
  $('#variants').hidden = e.variants.length < 2;
  $('#variants').replaceChildren(el('legend', { textContent: 'Lenguaje' }), ...e.variants.map((v, i) =>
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

async function drawSessions() {
  const list = await api('sessions');
  $('#saved').hidden = !list.length;
  $('#sessions').replaceChildren(...list.map((s) => {
    const drop = el('button', { className: 'quiet', type: 'button', textContent: 'Descartar' });
    drop.addEventListener('click', async () => {
      if (!confirm(`Se borrará tu código de «${s.title}». ¿Descartar?`)) return;
      drop.disabled = true;
      await api(`sessions/${s.id}/finish`, 'POST').catch((e) => { $('#message').textContent = e.message; });
      drawSessions();
    });
    const state = s.status === 'failed' ? 'No se pudo preparar' : s.status === 'preparing' ? 'Preparándose' : minutes(s.elapsedMs);
    return el('li', {}, el('b', { textContent: s.title }), el('span', { textContent: `${s.variant}, ${state}` }),
      el('a', { className: 'button primary', href: `/play/${s.id}`, textContent: s.status === 'failed' ? 'Ver el motivo' : 'Continuar' }), drop);
  }));
}

$('#filters').addEventListener('change', draw);
try {
  ({ labs } = await api('catalog'));
  const languages = new Set(labs.flatMap((l) => l.exercises.flatMap((e) => e.variants.map((v) => v.label))));
  $('[name=language]').append(...[...languages].sort().map((x) => el('option', { value: x, textContent: x })));
  draw();
  await drawSessions();
} catch (e) { $('#message').textContent = `No se ha podido cargar el catálogo: ${e.message}`; }
