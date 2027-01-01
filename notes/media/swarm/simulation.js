(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { initial, run, scene, prefetch, rate, duration } = window.SwarmData;
  const chart = new FleetChart($('map'));
  const rad = Math.PI / 180;
  const selected = () => Number($('who').value);
  const object = () => selected() ? cfg.boats[selected() - 1] : cfg.target;
  const heading = () => selected() ? 'psi' : 'course';
  const speed = () => Number($('speed').value);
  const loaded = () => clip ? (clip.frames.length - 1) / rate : 0;
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0];
  let cfg, clip, pending, drag, raf, stamp;
  let playing = false, buffering = false, at = 0, recorded = -1;

  function fields() {
    const obj = object();
    $('x').value = obj.x.toFixed(1);
    $('y').value = obj.y.toFixed(1);
    $('angle').value = Math.round(Math.atan2(Math.sin(obj[heading()]), Math.cos(obj[heading()])) / rad);
  }

  function buttons() {
    const locked = !!pending || !!clip;
    $('scene').disabled = $('pose').disabled = $('dice').disabled = $('all').disabled = locked;
    $('map').classList.toggle('editing', !locked);
    $('back').querySelector('span').textContent = pending && !clip ? 'Cancel' : 'Reset';
    $('back').disabled = !locked && JSON.stringify(cfg) === JSON.stringify(initial);
    $('play').disabled = !!pending && !clip;
    $('play').dataset.playing = String(playing && !!clip);
    $('play').textContent = !clip ? (pending ? 'Starting...' : 'Run simulation') :
      playing ? 'Pause' : at >= duration ? 'Replay' : 'Resume';
    $('seek').disabled = !clip;
  }

  function stop() {
    playing = buffering = false;
    cancelAnimationFrame(raf);
  }

  function reset() {
    stop();
    pending?.abort();
    pending = clip = drag = null;
    recorded = -1;
    at = 0;
    chart.reset();
    window.SwarmFeedback?.hide();
    $('recovery').hidden = true;
    $('hint').textContent = '';
    $('seek').style.setProperty('--loaded', '0%');
    $('map').classList.remove('dragging');
    $('count').value = cfg.boats.length;
    for (const key of ['mode', 'motion', 'load']) $(key).value = cfg[key];
    fields();
    buttons();
    draw();
  }

  function install(input) {
    cfg = input;
    const options = () => input.boats.map(b => new Option('Vessel ' + String(b.id).padStart(2, '0'), b.id));
    $('who').replaceChildren(new Option('Target', 0), ...options());
    $('inspect').replaceChildren(...options());
    $('who').value = 1;
    reset();
  }

  async function request(action) {
    const ref = new AbortController();
    pending = ref;
    const timer = setTimeout(() => ref.abort(), 25000);
    $('recovery').hidden = true;
    $('hint').textContent = '';
    buttons();
    try {
      await action(ref.signal);
    } catch (err) {
      if (pending !== ref) return;
      reset();
      $('hint').textContent = err.name === 'AbortError' ? 'Request timed out. Please retry.' :
        err.name === 'Error' ? err.message : 'Connection interrupted. Check your connection and try again.';
      $('retry-run').onclick = () => request(action);
      $('recovery').hidden = false;
    } finally {
      clearTimeout(timer);
      if (pending === ref) {
        pending = null;
        buttons();
      }
    }
  }

  function randomize() {
    const settings = {
      seed: random(), n: +$('count').value, mode: $('mode').value,
      motion: $('motion').value, load: +$('load').value
    };
    request(async signal => {
      const next = await scene(settings, signal);
      if (!signal.aborted) install(next);
    });
  }

  $('dice').onclick = $('count').onchange = $('mode').onchange = randomize;
  $('all').onclick = () => { $('count').value = 5 + random() % 8; randomize(); };
  for (const key of ['motion', 'load']) $(key).onchange = () => {
    cfg[key] = key === 'load' ? +$(key).value : $(key).value;
    buttons();
  };
  function select(id) {
    $('who').value = id;
    if (id) $('inspect').value = id;
    fields();
    draw();
  }
  $('who').onchange = () => select(selected());
  $('inspect').onchange = () => select(+$('inspect').value);
  function step(delta) {
    const n = cfg.boats.length;
    select((+$('inspect').value - 1 + delta + n) % n + 1);
  }
  $('previous').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  for (const key of ['x', 'y', 'angle']) $(key).onchange = () => {
    const v = $(key).valueAsNumber;
    if (Number.isFinite(v) && Math.abs(v) <= (key === 'angle' ? 360 : 200)) {
      object()[key === 'angle' ? heading() : key] = key === 'angle' ? v * rad : v;
      $('hint').textContent = '';
    } else {
      $('hint').textContent = 'Use coordinates within ±200 m and headings within ±360°.';
    }
    fields();
    buttons();
    draw();
  };

  function point(e) {
    const r = $('map').getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  $('map').onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const id = chart.hit(...point(e));
    if (id === null) return;
    if (pending || clip) {
      if (id > 0) select(id);
      return;
    }
    if (id >= 0) select(id);
    drag = { rotate: id === -1, pointer: e.pointerId };
    $('map').setPointerCapture(e.pointerId);
    $('map').classList.add('dragging');
    fields();
    draw();
  };
  $('map').onpointermove = e => {
    if (pending || clip) {
      $('map').style.cursor = chart.hit(...point(e)) > 0 ? 'pointer' : '';
      return;
    }
    if (!drag) {
      $('map').style.cursor = chart.hit(...point(e)) === null ? '' : 'grab';
      return;
    }
    if (drag.pointer !== e.pointerId) return;
    const p = chart.world(...point(e)), obj = object();
    if (drag.rotate) obj[heading()] = Math.atan2(p.y - obj.y, p.x - obj.x);
    else for (const k of ['x', 'y']) obj[k] = Math.max(-200, Math.min(200, p[k]));
    $('hint').textContent = '';
    fields();
    draw();
  };
  $('map').onlostpointercapture = () => {
    drag = null;
    $('map').classList.remove('dragging');
    buttons();
    draw();
  };

  function pose(index) {
    const i = Math.floor(index), f = index - i;
    const a = clip.frames[i], b = clip.frames[i + 1] || a;
    const pos = j => a[j] + f * (b[j] - a[j]);
    const target = { x: pos(0), y: pos(1) };
    const boats = cfg.boats.map(({id}, k) => {
      const j = 2 + 3 * k, delta = (b[j + 2] - a[j + 2] + 540) % 360 - 180;
      return { id, x: pos(j), y: pos(j + 1), psi: (a[j + 2] + f * delta) * rad };
    });
    return { target, boats };
  }

  function draw(dt = 0) {
    let state = cfg;
    if (clip) {
      // Frame indices are tied to simulation time, not the size of the current buffer.
      const index = Math.min(at * rate, clip.frames.length - 1), i = Math.floor(index);
      if (i < recorded || i - recorded > 48) {
        chart.reset();
        recorded = Math.max(-1, i - 48);
      }
      while (recorded < i) chart.record(pose(++recorded));
      state = pose(index);
    }
    chart.draw(state.boats, state.target, selected(), !clip, !!drag, dt);
    window.drawThrust(clip, +$('inspect').value, at);
    $('seek').value = at;
    $('seek').style.setProperty('--played', (100 * at / duration) + '%');
    $('time').textContent = at.toFixed(1) + ' / 180 s';
    const phase = !clip ? 'Initial positions' : at >= duration ?
      (clip.ok ? 'Sustained encirclement achieved' : 'Sustained encirclement not achieved') :
      buffering ? 'Buffering...' : playing ? 'In motion' : 'Paused';
    if ($('phase').textContent !== phase) {
      $('phase').textContent = phase;
      $('phase').dataset.success = at >= duration ? String(clip.ok) : '';
      if (at >= duration && clip.complete) window.SwarmFeedback?.show(cfg, clip);
    }
  }

  function advance(now) {
    const dt = Math.max(0, Math.min((now - stamp) / 1000, 0.15));
    stamp = now;
    at = Math.min(loaded(), at + dt * speed());
    if (at >= duration) {
      stop();
      buttons();
    } else if (at >= loaded()) {
      buffering = true;
    }
    draw(dt);
    if (playing && !buffering) raf = requestAnimationFrame(advance);
  }

  function resume() {
    playing = true;
    buffering = !clip.complete && loaded() - at < Math.max(1, speed() / 2);
    buttons();
    draw();
    if (!buffering) {
      stamp = performance.now();
      raf = requestAnimationFrame(advance);
    }
  }

  function receive(next) {
    const first = !clip;
    clip = next;
    $('seek').style.setProperty('--loaded', (100 * loaded() / duration) + '%');
    if (first || buffering) resume();
  }

  $('speed').onchange = () => { if (buffering) resume(); };
  $('back').onclick = () => {
    if (pending || clip) reset();
    else install(structuredClone(initial));
  };
  $('seek').oninput = () => {
    stop();
    at = Math.min($('seek').valueAsNumber, loaded());
    buttons();
    draw();
  };
  $('play').onclick = () => {
    if (!clip) {
      if (!selected()) select(+$('inspect').value);
      $('edit').open = false;
      $('map').style.cursor = '';
      request(signal => run(cfg, signal, receive));
    } else if (playing) {
      stop();
      buttons();
      draw();
    } else {
      if (at >= duration) at = 0;
      resume();
    }
  };

  $('play-example').onclick = () => {
    install(structuredClone(initial));
    $('play').click();
  };
  install(structuredClone(initial));
  $('sim-view').hidden = false;
  $('unavailable').hidden = true;
  new ResizeObserver(() => draw()).observe($('map'));
  if ('IntersectionObserver' in window && !navigator.connection?.saveData) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (window.requestIdleCallback) requestIdleCallback(prefetch, { timeout: 1200 });
      else setTimeout(prefetch, 0);
    }, { rootMargin: '180px' });
    observer.observe($('map'));
  }
})();
