const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const id = location.pathname.split('/')[2];
const TABS = ['statement', 'result', 'hints', 'guide'];
const BULB = 'M8 1a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4V12c0-.8.4-1.5 1-2a5 5 0 0 0-3-9ZM6.2 15.2h3.6';
// El editor guarda solo a los 400 ms: se espera a que el último cambio llegue al disco.
const autosaved = () => new Promise((r) => setTimeout(r, 700));

let view = null;
let seenAt = 0;
let editorReady = false;
let entered = false;
let busy = false;
let testing = false;

async function api(action, body) {
  const res = await fetch(`/api/sessions/${id}${action ? `/${action}` : ''}`, action ? { method: 'POST', body: body && JSON.stringify(body) } : {});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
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
  $('#toggle').textContent = open ? 'Ocultar panel' : 'Ver panel';
  $('#toggle').setAttribute('aria-expanded', String(open));
}

/** Pregunta y devuelve el valor del botón pulsado, o '' si se cancela. */
function ask(title, text, options) {
  $('#ask-title').textContent = title;
  $('#ask-text').textContent = text;
  $('#ask-actions').replaceChildren(el('button', { value: '', className: 'quiet', textContent: 'Seguir jugando' }),
    ...options.map(([value, label], i) => el('button', { value, textContent: label, className: i === options.length - 1 ? 'primary' : 'quiet' })));
  $('#ask').returnValue = '';
  $('#ask').showModal();
  return new Promise((r) => $('#ask').addEventListener('close', () => r($('#ask').returnValue), { once: true }));
}

async function fullscreen() {
  try {
    await document.documentElement.requestFullscreen();
    // Deja la tecla Escape para el editor; se sale manteniéndola pulsada.
    await navigator.keyboard?.lock?.(['Escape']);
  } catch { /* el navegador puede no permitirlo: se juega igual en la ventana */ }
}

function drawClock() {
  if (!view) return;
  const ms = view.elapsedMs + (view.status === 'running' ? Math.min(Date.now() - seenAt, 5000) : 0);
  const s = Math.floor(ms / 1000);
  const two = (n) => String(n).padStart(2, '0');
  $('#clock').textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

function drawBulbs(lit, total) {
  const before = $('#bulbs').querySelectorAll('.on').length;
  $('#bulbs').innerHTML = Array.from({ length: total }, (_, i) =>
    `<svg viewBox="0 0 16 17" class="bulb${i < lit ? ' on' : ''}${i >= before && i < lit && entered ? ' new' : ''}"><path d="${BULB}"/></svg>`).join('');
  $('#hint-label').textContent = lit < total ? `Pista ${lit + 1} de ${total}` : 'Sin más pistas';
}

function drawResult() {
  const box = $('#result');
  if (view.testing) return box.replaceChildren(el('p', { className: 'verdict', textContent: 'Probando tu código' }));
  const t = view.lastTest;
  if (!t) return box.replaceChildren(el('p', { textContent: 'Pulsa «Probar» para pasar los tests del ejercicio.' }));
  const passed = t.cases.filter((c) => c.status === 'pass').length;
  const verdict = t.ok ? 'Resuelto: todos los tests pasan'
    : t.timedOut ? 'Tu código no ha terminado en 3 minutos'
      : t.total ? `Pasan ${passed} de ${t.total} tests` : 'Los tests no se han podido ejecutar';
  const help = t.ok ? 'Antes de terminar, explica en voz alta qué hace tu solución y cuánto cuesta.'
    : t.timedOut ? 'Busca un bucle que no avance o una espera sin fin.'
      : t.total ? '' : 'Suele ser un error de sintaxis o de compilación. Mira la salida completa.';
  return box.replaceChildren(
    el('p', { className: `verdict ${t.ok ? 'pass' : 'fail'}`, textContent: verdict }),
    ...(help ? [el('p', { textContent: help })] : []),
    el('ul', { className: 'cases' }, ...t.cases.map((c) => el('li', {},
      el('span', { className: c.status, textContent: { pass: 'Pasa: ', fail: 'Falla: ', skip: 'Omitido: ' }[c.status] }),
      c.name.split('.').pop(), ...(c.message ? [el('p', { textContent: c.message })] : [])))),
    el('details', { open: !t.total }, el('summary', { textContent: 'Salida completa' }), el('pre', { textContent: t.output || 'Sin salida' })));
}

function drawHints() {
  $('#hints').replaceChildren(view.hints.length
    ? el('ol', { className: 'clues' }, ...view.hints.map((h) => el('li', { textContent: h.text })))
    : el('p', { textContent: `Hay ${view.hintsTotal} pistas, de menos a más concretas. Cada una aparece también como comentario junto al código.` }));
}

function drawGuide() {
  $('#tab-guide').hidden = !view.guide;
  if (!view.guide) return;
  const button = (label, action, body, className) => {
    const b = el('button', { type: 'button', className, textContent: label });
    b.addEventListener('click', () => act(action, body, b));
    return b;
  };
  const steps = view.guide.steps.map((s, i) => {
    const text = el('div'); text.innerHTML = s.text;
    const n = i + 1;
    return el('details', { className: 'step', open: n === Math.max(view.guide.applied, 1) },
      el('summary', { textContent: `Paso ${n}: ${s.title}${view.guide.applied === n ? ' (aplicado)' : ''}` }), text,
      el('div', { className: 'actions' }, button('Comparar con mi código', 'show-step', { step: n }, 'quiet'), button('Aplicar este paso', 'apply-step', { step: n }, 'primary')));
  });
  const intro = el('div'); intro.innerHTML = view.guide.intro;
  const outro = el('div'); outro.innerHTML = view.guide.outro;
  $('#guide').replaceChildren(intro, ...steps, el('div', { className: 'actions' }, button('Volver a mi versión', 'restore-mine', undefined, 'quiet')), outro);
}

const DRAWN = {};
/** Redibuja un bloque solo si sus datos han cambiado, para no perder el desplazamiento. */
function when(name, data, draw) {
  const now = JSON.stringify(data);
  if (DRAWN[name] !== now) { DRAWN[name] = now; draw(); }
}

function drawCover() {
  $('#cover').hidden = view.status === 'running' && entered;
  $('#tools').hidden = view.status !== 'running' || !entered;
  if ($('#cover').hidden) return;
  const [title, text, action] = {
    preparing: ['Preparando el ejercicio', 'La primera vez se descarga el editor y tarda varios minutos. Las siguientes son segundos.', null],
    failed: ['No se ha podido preparar', view.error, 'Volver a intentarlo'],
    stopped: ['Ejercicio en pausa', 'Tu código, tus pistas y tu tiempo están guardados.', 'Continuar'],
    running: editorReady ? ['Todo listo', 'Escape se queda en el editor. Para salir de la pantalla completa, mantén pulsada la tecla.', 'Entrar'] : ['Abriendo el editor', 'Tarda unos segundos.', null],
  }[view.status];
  $('#cover-title').textContent = title;
  $('#cover-text').textContent = text ?? '';
  $('#enter').hidden = !action;
  if (action) $('#enter').textContent = action;
  $('#log').replaceChildren(...(view.status === 'preparing' ? view.log : []).map((l) => el('li', { textContent: l.slice(0, 160) })));
}

function render(next) {
  view = { ...next, testing: testing || next.testing };
  seenAt = Date.now();
  document.title = `${view.title} - StackQuest`;
  $('#title').textContent = view.title;
  when('statement', view.statement, () => { $('#statement').innerHTML = view.statement; });
  when('result', [view.lastTest, view.testing], drawResult);
  when('hints', view.hints, () => { drawHints(); drawBulbs(view.hints.length, view.hintsTotal); });
  when('guide', view.guide, drawGuide);
  $('#test').disabled = view.testing;
  $('#test').textContent = view.testing ? 'Probando' : 'Probar';
  $('#hint').disabled = view.hints.length >= view.hintsTotal;
  $('#give-up').hidden = Boolean(view.guide);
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

/** Ejecuta una acción. Con `fresh`, espera antes a que el editor guarde lo último que se ha escrito. */
async function act(action, body, button, fresh) {
  if (busy) { toast(testing ? 'Espera a que terminen los tests.' : 'Espera a que termine la acción anterior.'); return null; }
  busy = true;
  testing = action === 'test';
  if (button) button.disabled = true;
  if (testing) render(view);
  try {
    if (fresh) await autosaved();
    const next = await api(action, body);
    testing = false;
    if (next.id) render(next);
    return next;
  } catch (e) { toast(e.message); return null; } finally { busy = false; testing = false; if (button?.isConnected) button.disabled = false; if (view) render({ ...view, testing: false }); }
}

$('#enter').addEventListener('click', async () => {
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
  $('#editor').focus();
});
$('#test').addEventListener('click', async () => {
  if (!busy) show('result');
  await act('test', undefined, undefined, true);
});
$('#hint').addEventListener('click', async () => { if (await act('hint')) show('hints'); });
$('#give-up').addEventListener('click', async () => {
  if (await ask('¿Ver la solución explicada?', 'Verás la guía completa y podrás aplicar cada paso. Tu versión se guarda y puedes volver a ella.', [['yes', 'Me rindo']])) {
    if (await act('give-up', undefined, undefined, true)) show('guide');
  }
});
async function save() {
  const r = await act('save', undefined, undefined, true);
  if (r) toast(r.saved ? `Copia guardada en intentos/${r.saved}` : 'Aún no has cambiado nada: no hay nada que guardar.');
  return r;
}
$('#save').addEventListener('click', save);
$('#reset').addEventListener('click', async () => {
  if (await ask('¿Empezar de cero?', 'Se borran tu código, las pistas usadas y el tiempo. Si quieres conservar tu código, guarda antes una copia.', [['yes', 'Reiniciar']])) {
    if (await act('reset')) { show('statement'); toast('Ejercicio reiniciado'); }
  }
});
$('#finish').addEventListener('click', async () => {
  const answer = await ask('¿Terminar el ejercicio?', 'Al terminar se borra el código de esta sesión. Una copia guardada queda en la carpeta intentos, fuera de Git.',
    [['drop', 'Terminar sin guardar'], ['save', 'Guardar y terminar']]);
  if (!answer || (answer === 'save' && !await save())) return;
  if (await act('finish')) location.href = '/';
});
$('#toggle').addEventListener('click', () => panel($('#panel').hidden));
$('#full').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : fullscreen()));
document.addEventListener('fullscreenchange', () => { $('#full').textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'; });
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
    if (view.status === 'running' && !editorReady && !opening) { opening = true; await openEditor(); opening = false; }
    if (view.status === 'stopped') { entered = false; drawCover(); }
  } catch (e) {
    opening = false;
    if (/no existe/.test(e.message)) { location.replace('/'); return; }
    toast('Sin conexión con StackQuest. Comprueba que Docker sigue en marcha.');
  }
  setTimeout(poll, 2000);
}
show('statement');
setInterval(drawClock, 500);
poll();
