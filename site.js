(function () {
  function initSectionNav() {
    const nav = document.querySelector('[data-nav-context="home"]');
    if (!nav) return;
    const sections = Array.from(nav.querySelectorAll('a[href^="#"]'), (link) => ({
      link,
      section: document.getElementById(link.hash.slice(1)),
    })).filter(({ section }) => section);
    if (!sections.length) return;

    let active;
    let frame;
    function update() {
      frame = null;
      const top = nav.offsetHeight;
      const marker = Math.max(top + 24, window.innerHeight * 0.3);
      let current = sections[0];
      for (const item of sections) {
        if (item.section.getBoundingClientRect().top > marker) break;
        current = item;
      }

      // Short sections near the end may share the same scroll position.
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        const target = sections.find(({ link }) => link.hash === location.hash);
        current = target && target.section.getBoundingClientRect().top >= top - 1
          ? target : sections[sections.length - 1];
      }
      if (active === current.link) return;
      active?.removeAttribute('aria-current');
      active = current.link;
      active.setAttribute('aria-current', 'location');

      const rect = active.getBoundingClientRect();
      const bounds = nav.getBoundingClientRect();
      if (rect.left < bounds.left) nav.scrollLeft += rect.left - bounds.left;
      if (rect.right > bounds.right) nav.scrollLeft += rect.right - bounds.right;
    }

    function scheduleUpdate() {
      if (frame == null) frame = requestAnimationFrame(update);
    }
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('hashchange', scheduleUpdate);
    window.addEventListener('resize', scheduleUpdate);
    if ('ResizeObserver' in window) new ResizeObserver(scheduleUpdate).observe(document.body);
    update();
  }

  function initReveal() {
    const revealNodes = document.querySelectorAll('.reveal');
    if (!revealNodes.length || !('IntersectionObserver' in window) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0,
      }
    );

    revealNodes.forEach((node) => observer.observe(node));
  }

  function initHeatmapFallback() {
    document.querySelectorAll('[data-heatmap]').forEach((block) => {
      const image = block.querySelector('[data-heatmap-img]');
      const fallback = block.querySelector('[data-heatmap-fallback]');
      if (!image || !fallback) return;

      image.addEventListener('error', () => {
        image.style.display = 'none';
        fallback.hidden = false;
      });
    });
  }

  initSectionNav();
  initReveal();
  initHeatmapFallback();
})();
