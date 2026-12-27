const dialog = document.querySelector('.demo-player');
if (dialog && typeof dialog.showModal === 'function') {
  const stage = dialog.querySelector('.demo-stage');
  const video = stage.querySelector('video');
  const status = dialog.querySelector('.demo-status');
  const retry = dialog.querySelector('.demo-retry');
  const hd = dialog.querySelector('.demo-hd');
  let loadingTimer;
  let current;

  function message(text = '') {
    clearTimeout(loadingTimer);
    loadingTimer = null;
    status.textContent = text;
  }

  function loading() {
    if (loadingTimer || !dialog.open) return;
    loadingTimer = setTimeout(() => message('Loading simulation…'), 300);
  }

  function failed() {
    if (!dialog.open) return;
    stage.classList.add('is-pending');
    retry.hidden = false;
    message('Video unavailable.');
  }

  function play() {
    const link = current;
    retry.hidden = true;
    stage.classList.add('is-pending');
    message();
    loading();
    video.src = link.href;
    video.play().catch(error => {
      if (!dialog.open || link !== current || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        stage.classList.remove('is-pending');
        message('Press Play to start.');
      } else {
        failed();
      }
    });
  }

  for (const link of document.querySelectorAll('.demo-preview')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      current = link;
      const image = link.querySelector('img');
      dialog.querySelector('#demo-title').textContent = image.alt;
      dialog.querySelector('.demo-original').href = link.dataset.original;
      hd.hidden = !link.dataset.hd;
      if (hd.hidden) hd.removeAttribute('href');
      else hd.href = link.dataset.hd;

      // Keep the cached diagram visible until the video's first frame is available.
      stage.style.aspectRatio = link.dataset.ratio;
      stage.style.backgroundImage = `url("${image.currentSrc || image.src}")`;
      const frame = new Image();
      frame.onload = () => {
        if (current === link) stage.style.backgroundImage = `url("${frame.src}")`;
      };
      frame.src = link.dataset.poster;
      video.poster = frame.src;
      dialog.showModal();
      play();
    });
  }

  retry.addEventListener('click', play);
  video.addEventListener('waiting', () => {
    if (!video.paused && !video.error) loading();
  });
  video.addEventListener('playing', () => {
    stage.classList.remove('is-pending');
    message();
  });
  video.addEventListener('pause', () => {
    if (!video.error) message();
  });
  video.addEventListener('error', () => {
    if (video.error) failed();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    current = null;
    message();
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.load();
    stage.style.backgroundImage = '';
  });
}
