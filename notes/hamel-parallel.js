(() => {
  const frame = document.getElementById('hamel-view');
  const tools = document.querySelector('.animation-tools');
  const [toggle, next] = tools.querySelectorAll('button');
  const original = tools.querySelector('a');
  // Settled frames after each update in the original staggered-grid animation.
  const steps = [1.08, 2.58, 4.17, 5.25, 6.67, 8.25, 9.75];
  let media;

  function label(text, busy = false) {
    toggle.textContent = text;
    frame.setAttribute('aria-busy', String(busy));
    next.setAttribute('aria-disabled', String(busy || media instanceof HTMLImageElement));
  }

  function reset(text = '开始动画') {
    media.remove();
    media.removeAttribute('src');
    if (media instanceof HTMLVideoElement) media.load();
    media = null;
    label(text);
  }

  function mount(element) {
    media = element;
    media.className = 'motion';
    media.setAttribute('aria-hidden', 'true');
    frame.append(media);
    label('取消加载', true);
  }

  function fallback(video) {
    if (media !== video) return;
    reset();
    const gif = new Image();
    gif.alt = '';
    gif.onload = () => {
      if (media !== gif) return;
      gif.classList.add('ready');
      label('显示静态图');
    };
    gif.onerror = () => {
      if (media === gif) reset('重试动画');
    };
    mount(gif);
    gif.src = original.href;
  }

  function play(video) {
    video.play().catch(error => {
      if (error.name !== 'AbortError') fallback(video);
    });
  }

  function start(stepping) {
    const video = document.createElement('video');
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.onerror = () => fallback(video);
    video.onplaying = video.onseeked = () => {
      if (media !== video) return;
      video.classList.add('ready');
      label(video.paused ? '继续动画' : '暂停动画');
    };
    mount(video);
    if (stepping) {
      video.preload = 'auto';
      video.onloadedmetadata = () => { video.currentTime = steps[0]; };
    }
    video.src = frame.dataset.video;
    if (!stepping) play(video);
  }

  toggle.onclick = () => {
    if (!media) return start(false);
    if (!media.classList.contains('ready') || media instanceof HTMLImageElement) return reset();
    if (media.paused) return play(media);
    media.pause();
    label('继续动画');
  };

  next.onclick = () => {
    if (next.getAttribute('aria-disabled') === 'true') return;
    if (!media) return start(true);
    media.pause();
    media.currentTime = steps.find(time => time > media.currentTime + 0.01) ?? 0;
    label('继续动画');
  };
  tools.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' || event.target === original ||
        event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    next.click();
  });
  toggle.hidden = next.hidden = false;
})();
