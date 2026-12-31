const TIMES = [45, 60, 90];
const STATE = { preparing: 'being prepared', failed: 'could not be prepared', ready: 'ready to start', submitting: 'running the final tests', questions: 'follow-up questions', done: 'report ready' };
const clock = (ms) => `${String(Math.floor(ms / 60_000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** The part of the menu that starts interviews and lists the open ones. */
export function interviewMenu({ $, el, api, changed }) {
  let profiles = [];
  const value = (name) => $(`#interview-${name} input:checked`)?.value ?? '';
  const choices = (name, legend, list, kept) => $(`#interview-${name}`).replaceChildren(el('legend', { textContent: legend }),
    ...list.map(([id, label], i) => el('label', {}, el('input', { type: 'radio', name, value: id, checked: kept ? String(id) === kept : i === 0 }), el('span', { textContent: label }))));

  function drawStacks() {
    const { stacks } = profiles.find((p) => p.id === value('profile'));
    $('#interview-stack').hidden = !stacks.length;
    choices('stack', 'Technology', stacks.length ? [['', 'Any'], ...stacks.map((s) => [s.id, s.label])] : []);
  }

  function drawLeft() {
    const minutes = Number(value('minutes'));
    const { fresh, total, minutes: work } = profiles.find((p) => p.id === value('profile')).counts[value('stack')][minutes];
    const few = fresh > 0 && (fresh < 3 || work < minutes / 2);
    const repeat = $('[name=repeat]');
    $('#interview-repeat').hidden = fresh > 0 && !few;
    if ($('#interview-repeat').hidden) repeat.checked = false;
    $('#interview-left').textContent = fresh === 0 ? `You have done all ${total} exercises that fit in ${minutes} minutes. Choose another profile or time, or include the ones you have done.`
      : few ? `Only ${fresh} ${fresh === 1 ? 'exercise' : 'exercises'} left that you have not done, so the interview may be shorter than ${minutes} minutes.`
        : `${fresh} exercises that you have not done fit in ${minutes} minutes. The clock starts when you say so, after everything is ready.`;
    $('#interview-go').disabled = fresh === 0 && !repeat.checked;
  }

  $('#interview-open').addEventListener('click', async () => {
    $('#interview-error').textContent = '';
    try { ({ profiles } = await api('interviews')); } catch (e) { $('#message').textContent = e.message; return; }
    choices('profile', 'Profile', profiles.map((p) => [p.id, p.label]), value('profile'));
    choices('minutes', 'Time', TIMES.map((m) => [m, `${m} minutes`]), value('minutes'));
    drawStacks();
    drawLeft();
    $('#interview').showModal();
    $('#interview-profile input:checked').focus();
  });
  $('#interview').addEventListener('change', (e) => { if (e.target.name === 'profile') drawStacks(); drawLeft(); });

  $('#interview-go').addEventListener('click', async () => {
    $('#interview-go').disabled = true;
    $('#interview-error').textContent = '';
    try {
      const { session } = await api('interviews', 'POST', { profile: value('profile'), stack: value('stack'), minutes: Number(value('minutes')), repeat: $('[name=repeat]').checked });
      location.href = `/play/${session}`;
    } catch (e) { $('#interview-error').textContent = e.message; $('#interview-go').disabled = false; }
  });

  return {
    /** Rows for the list of what is open. */
    async open() {
      const { open } = await api('interviews');
      return open.map((i) => {
        const drop = el('button', { className: 'quiet', type: 'button', textContent: 'Discard' });
        drop.addEventListener('click', async () => {
          if (!confirm(`Your code and the report of this interview will be deleted. Its exercises count as done. Discard it?`)) return;
          drop.disabled = true;
          await api(`interviews/${i.id}/finish`, 'POST').catch((e) => { $('#message').textContent = e.message; });
          changed();
        });
        const state = STATE[i.phase] ?? `${clock(i.leftMs)} left${i.phase === 'break' ? ', clock stopped' : ', clock running'}`;
        return el('li', {}, el('b', { textContent: `Interview: ${i.profile}` }), el('span', { textContent: `${i.minutes} minutes, ${state}` }),
          el('a', { className: 'button primary', href: `/play/${i.session}`, textContent: i.phase === 'failed' ? 'See why' : i.phase === 'done' ? 'Open' : 'Continue' }), drop);
      });
    },
  };
}
