for (const button of document.querySelectorAll('.demo-toggle')) {
  const stage = document.getElementById(button.getAttribute('aria-controls'));
  const gifLink = button.parentElement.querySelector('.demo-original');
  const idleLabel = button.textContent;
  let media = null;

  function state(name, label) {
    button.dataset.state = name;
    button.textContent = label;
    stage.setAttribute('aria-busy', String(name === 'loading'));
  }

  function stop(failed = false) {
    stage.classList.remove('is-playing');
    media.remove();
    media.removeAttribute('src');
    if (media instanceof HTMLVideoElement) media.load();
    media = null;
    state(failed ? 'failed' : 'idle', failed ? 'Retry simulation' : idleLabel);
  }

  function mount(element, event) {
    media = element;
    element.className = 'motion';
    element.setAttribute('aria-hidden', 'true');
    element.addEventListener(event, () => {
      if (element !== media) return;
      stage.classList.add('is-playing');
      state('playing', 'Static figure');
    });
    stage.append(element);
    state('loading', 'Cancel loading');
  }

  function playGif() {
    const gif = new Image();
    gif.alt = '';
    gif.onerror = () => {
      if (gif === media) stop(true);
    };
    mount(gif, 'load');
    gif.src = button.dataset.gif || gifLink.href;
  }

  function playVideo() {
    const video = document.createElement('video');
    if (!video.canPlayType('video/mp4')) return playGif();

    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.onwaiting = () => {
      if (video === media) state('loading', 'Cancel loading');
    };
    const failed = () => {
      // An old play promise may reject after a quick cancel and restart.
      if (video !== media) return;
      const decodeFailure = video.error?.code === MediaError.MEDIA_ERR_DECODE;
      stop(!decodeFailure);
      // Don't fetch a large GIF automatically after a network failure.
      if (decodeFailure) playGif();
    };
    video.onerror = failed;
    mount(video, 'playing');
    video.src = button.dataset.video;
    video.play().catch(failed);
  }

  button.hidden = false;
  button.addEventListener('click', () => {
    if (media) stop();
    else playVideo();
  });
}
