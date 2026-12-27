(() => {
  const filter = document.querySelector('.notes-filter');
  const input = filter.querySelector('input');
  const meta = filter.querySelector('[data-notes-filter-meta]');
  const list = document.querySelector('[data-notes-list]');
  const notes = Array.from(list.querySelectorAll('.note-row'), (row) => ({
    row,
    text: `${row.querySelector('.note-title').textContent} ${row.dataset.tags || ''}`.toLowerCase(),
  }));
  if (!notes.length) return;

  const empty = document.createElement('li');
  empty.className = 'outline-empty';
  empty.textContent = 'No matching notes.';
  list.append(empty);

  function search() {
    const query = input.value.trim();
    const tokens = query.toLowerCase().split(/\s+/);
    let count = 0;
    for (const { row, text } of notes) {
      row.hidden = !tokens.every((token) => text.includes(token));
      if (!row.hidden) count++;
    }
    empty.hidden = count !== 0;
    meta.textContent = query
      ? `${count} result(s) for "${query}".`
      : `Showing ${count} of ${notes.length} note(s).`;
  }

  input.value = new URLSearchParams(location.search).get('q') || '';
  input.addEventListener('input', () => {
    search();
    const url = new URL(location.href);
    const query = input.value.trim();
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    if (url.href !== location.href && location.protocol !== 'file:') {
      history.replaceState(history.state, '', url);
    }
  });
  search();
  filter.hidden = false;
})();
