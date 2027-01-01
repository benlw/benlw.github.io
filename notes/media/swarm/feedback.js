(() => {
  'use strict';
  const endpoint = 'https://api.5imcs.com/api/feedback';
  const form = document.getElementById('feedback');
  const votes = form.querySelectorAll('[data-vote]');
  const message = form.querySelector('.rating-message');
  const retry = form.querySelector('#retry-feedback');
  const details = form.querySelector('#reasons');
  const submit = form.querySelector('[type=submit]');
  const comment = form.querySelector('textarea');
  const tags = [...details.querySelectorAll('input')];
  // A replay of the same scenario in this tab edits its existing vote.
  const runs = new Map();
  let current, retryAfter = 0;

  function render(run) {
    if (run !== current) return;
    for (const button of votes) {
      const chosen = run.vote === button.dataset.vote;
      button.setAttribute('aria-pressed', String(chosen));
      button.disabled = run.pending;
      button.title = chosen ? 'Remove rating' : button.getAttribute('aria-label');
    }
    details.hidden = run.vote !== 'down';
    submit.disabled = run.pending || !run.dirty;
    retry.hidden = !run.failed;
    message.classList.toggle('error', run.failed);
    message.textContent = run.message;
  }

  async function send(run, payload) {
    if (run.pending) return;
    run.pending = true;
    run.failed = false;
    run.message = 'Saving…';
    render(run);
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), 8000);
    try {
      if (Date.now() < retryAfter) throw Error();
      const res = await fetch(endpoint, {
        method: 'POST', signal: control.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-store', redirect: 'error', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.status === 429) {
        retryAfter = Date.now() + (Number(res.headers.get('Retry-After')) || 60) * 1000;
      }
      if (res.status !== 204) throw Error();
      run.message = run.vote ? 'Feedback saved. Thank you.' : 'Rating removed.';
    } catch {
      run.failed = payload;
      run.message = Date.now() < retryAfter ? 'Please wait a minute before retrying.' : 'Not saved. Please retry.';
    } finally {
      clearTimeout(timer);
      run.pending = false;
      render(run);
    }
  }

  function save(vote) {
    const run = current;
    if (!run || run.pending) return;
    run.vote = vote;
    run.dirty = false;
    if (vote !== 'down') {
      form.reset();
      run.reasons = [];
      run.comment = '';
    }
    const request = { id: run.id, revision: ++run.revision, vote };
    if (vote) Object.assign(request, {
      input: run.input, outcome: run.outcome, time: Number(document.getElementById('seek').value),
      release: run.release, reasons: run.reasons, comment: run.comment.trim()
    });
    send(run, request);
  }

  for (const button of votes) button.onclick = () => {
    const vote = button.dataset.vote;
    save(vote === current.vote ? null : vote);
  };
  retry.onclick = () => send(current, current.failed);
  form.oninput = () => {
    current.reasons = tags.filter(tag => tag.checked).map(tag => tag.value);
    current.comment = comment.value;
    current.dirty = true;
    message.textContent = '';
    submit.disabled = current.pending;
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (current?.vote === 'down' && current.dirty) save('down');
  };

  window.SwarmFeedback = {
    hide() {
      form.hidden = true;
      current = null;
    },
    show(input, clip) {
      if (current || !crypto.randomUUID) return;
      const key = JSON.stringify([clip.release, input]);
      if (!runs.has(key)) {
        if (runs.size >= 6) runs.delete(runs.keys().next().value);
        runs.set(key, {
          id: crypto.randomUUID(), input: structuredClone(input), outcome: clip.ok,
          release: clip.release, revision: 0, vote: null, message: '', reasons: [], comment: ''
        });
      }
      current = runs.get(key);
      form.reset();
      comment.value = current.comment;
      for (const tag of tags) tag.checked = current.reasons.includes(tag.value);
      form.hidden = false;
      render(current);
    }
  };
})();
