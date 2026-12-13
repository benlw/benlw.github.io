const dialog = document.querySelector('.demo-player');
if (dialog && typeof dialog.showModal === 'function') {
  const video = dialog.querySelector('video');
  const status = dialog.querySelector('[role="status"]');
  const failed = 'Video unavailable. Try the original GIF below.';
  for (const link of document.querySelectorAll('.demo-preview')) {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      dialog.querySelector('#demo-title').textContent = link.querySelector('img').alt;
      dialog.querySelector('.demo-original').href = link.dataset.original;
      dialog.showModal();
      status.textContent = 'Loading simulation...';
      video.src = link.href;
      video.play().catch((error) => {
        if (!dialog.open || video.src !== link.href || error.name === 'AbortError') return;
        status.textContent = error.name === 'NotAllowedError'
          ? 'Press Play to start the simulation.'
          : failed;
      });
    });
  }
  video.addEventListener('waiting', () => {
    if (!video.paused) status.textContent = 'Loading simulation...';
  });
  video.addEventListener('playing', () => { status.textContent = ''; });
  video.addEventListener('pause', () => {
    if (!video.error) status.textContent = '';
  });
  video.addEventListener('error', () => {
    if (dialog.open) status.textContent = failed;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    status.textContent = '';
    video.pause();
    video.removeAttribute('src');
    video.load();
  });
}
