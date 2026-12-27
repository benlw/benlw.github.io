(function () {
  function initSectionNav() {
    const nav = document.querySelector('[data-site-nav]');
    if (!nav) return;

    function measureNav() {
      document.documentElement.style.setProperty('--nav-height', `${nav.offsetHeight}px`);
    }
    measureNav();

    function revealLink(link) {
      if (!link || nav.scrollWidth <= nav.clientWidth) return;
      const rect = link.getBoundingClientRect();
      const bounds = nav.getBoundingClientRect();
      if (rect.left < bounds.left) nav.scrollLeft += rect.left - bounds.left;
      if (rect.right > bounds.right) nav.scrollLeft += rect.right - bounds.right;
    }

    // Font loading and rotation can push the current link out of the scrollable bar.
    function revealCurrent() {
      revealLink(nav.querySelector('[aria-current]'));
    }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        measureNav();
        revealCurrent();
      });
      observer.observe(nav);
      const links = nav.querySelector('.nav-links');
      if (links) observer.observe(links);
    }
    if (nav.dataset.navContext !== 'home') {
      revealCurrent();
      return;
    }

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
      revealLink(active);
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
      const chart = block.querySelector('.heatmap-scroll');
      if (!image || !fallback || !chart) return;

      function showFallback() {
        chart.hidden = true;
        fallback.hidden = false;
      }
      image.addEventListener('error', showFallback);
      if (image.complete && !image.naturalWidth) showFallback();
    });
  }

  initSectionNav();
  initReveal();
  initHeatmapFallback();
})();
