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
      // A tall viewport must not skip the section just below the sticky nav.
      const marker = Math.max(top + 24, Math.min(window.innerHeight * 0.3, top + 160));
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

  function initActivity() {
    const block = document.querySelector('[data-activity]');
    if (!block) return;
    const calendar = block.querySelector('.activity-calendar');
    const days = Array.from(calendar.querySelectorAll('[data-level]'));
    const status = block.querySelector('[role="status"]');
    const summary = status.textContent;
    const start = Date.parse(calendar.dataset.start);
    const format = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    });
    const labels = ['No activity', 'Low', 'Moderate', 'High', 'Very high'];
    let current = -1;
    let timeout;

    function reset() {
      clearTimeout(timeout);
      days[current]?.classList.remove('is-current');
      current = -1;
      status.textContent = summary;
    }

    function show(index) {
      reset();
      current = index;
      const day = days[current];
      day.classList.add('is-current');
      const date = format.format(start + current * 86400000);
      status.textContent = date + ' \u00b7 ' + labels[day.dataset.level];
    }

    calendar.tabIndex = 0;
    calendar.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch') return;
      const index = days.indexOf(event.target);
      if (index !== -1) show(index);
    });
    calendar.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') reset();
    });
    calendar.addEventListener('click', (event) => {
      const index = days.indexOf(event.target);
      if (index === -1) return reset();
      show(index);
      timeout = setTimeout(reset, 4000);
    });
    calendar.addEventListener('blur', reset);
    calendar.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') return reset();
      const last = days.length - 1;
      const index = current === -1 ? last : current;
      const next = {
        ArrowLeft: index - 7, ArrowRight: index + 7,
        ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: last,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      show(Math.max(0, Math.min(last, next)));
    });
  }

  initSectionNav();
  initReveal();
  initActivity();
})();
