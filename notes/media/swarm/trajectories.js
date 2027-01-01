/* Custom trajectories and optional sampled thrust stay in this page's memory. */
(() => {
  'use strict';
  const endpoint = 'https://api.5imcs.com/api/sim';
  const initial = JSON.parse(document.getElementById('initial-state').textContent);
  // Keep the cached replay on the same release as its loader.
  const loader = new URL(document.currentScript.src);
  const sampleURL = new URL(`example.js${loader.search}`, loader);
  sampleURL.searchParams.set('scene', `${initial.mode}-${initial.seed}`);
  const sampleKey = JSON.stringify(initial);
  const cache = new Map();
  const rate = 5, thrustRate = 2, duration = 180, total = duration * rate + 1;
  let sample;

  function prefetch() {
    if (!sample) {
      sample = new Promise(resolve => {
        const script = document.createElement('script');
        script.src = sampleURL;
        const timer = setTimeout(() => finish(null), 8000);
        function finish(data) {
          clearTimeout(timer);
          resolve(data);
          delete window.swarmExample;
          script.remove();
        }
        script.onload = () => finish(window.swarmExample);
        script.onerror = () => finish(null);
        document.head.append(script);
      });
    }
    return sample;
  }

  async function request(op, input, signal) {
    const res = await fetch(endpoint, {
      method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
      referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        op, input, stream: op === 'run' && 'ReadableStream' in window,
        thrust: op === 'run', release: op === 'run'
      }),
      signal
    });
    if (res.status === 429) throw Error('Too many requests. Please try again in a minute.');
    if (res.status === 400 || res.status === 422) {
      throw Error('Check the vessel spacing and distance to the target, then try again.');
    }
    if (!res.ok) throw Error('The simulation is unavailable. Please try again shortly.');
    return res;
  }

  // Network chunks need not end on frame or line boundaries.
  async function* batches(res) {
    if (!res.headers.get('content-type')?.includes('application/x-ndjson')) {
      yield { start: 0, ...await res.json() };
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let rest = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        rest += decoder.decode(value, { stream: !done });
        const lines = rest.split('\n');
        rest = lines.pop();
        for (const line of lines) if (line.trim()) yield JSON.parse(line);
        if (done) break;
      }
      if (rest.trim()) yield JSON.parse(rest);
    } finally {
      reader.releaseLock();
    }
  }

  async function scene(settings, signal) {
    const response = await request('scene', settings, signal);
    const cfg = await response.json();
    if (cfg.boats?.length !== settings.n || !cfg.target) throw Error('Invalid initial positions.');
    return cfg;
  }

  async function run(cfg, signal, update) {
    const key = JSON.stringify(cfg);
    if (cache.has(key)) {
      const saved = cache.get(key);
      cache.delete(key);
      cache.set(key, saved);
      update(saved);
      return;
    }
    const clip = { frames: [], duration, complete: false, release: 'fleet-1' };
    const width = cfg.boats.length * 3 + 2;
    function append(batch) {
      const { frames, start, ok, thrust } = batch;
      if (clip.complete || batch.duration !== duration || start !== clip.frames.length ||
          !Array.isArray(frames) || !frames.length || start + frames.length > total ||
          frames.some(f => !Array.isArray(f) || f.length !== width || !f.every(Number.isFinite)) ||
          (start + frames.length === total) !== (typeof ok === 'boolean')) {
        throw Error('Incomplete trajectory. Please retry.');
      }
      // Older responses have no force samples. Never synthesize them from the motion.
      if (thrust !== undefined || clip.thrust) {
        const last = Math.floor((start + frames.length - 1) * thrustRate / rate);
        if (!Array.isArray(thrust) || (start && !clip.thrust) ||
            (clip.thrust?.length || 0) + thrust.length !== last + 1 ||
            thrust.some(row => !Array.isArray(row) || row.length !== cfg.boats.length * 2 ||
              row.some(value => !Number.isInteger(value) || Math.abs(value) > 24))) {
          throw Error('Incomplete thrust data. Please retry.');
        }
        clip.thrust ??= [];
        clip.thrust.push(...thrust);
      }
      clip.frames.push(...frames);
      clip.complete = typeof ok === 'boolean';
      clip.ok = ok;
      if (clip.complete && batch.release) clip.release = batch.release;
      update(clip);
    }
    if (key === sampleKey) {
      const preset = await prefetch();
      signal.throwIfAborted();
      if (preset?.frames?.length === total && typeof preset.ok === 'boolean') {
        append({ start: 0, ...preset });
        if (clip.complete) return;
      }
    }
    const res = await request('run', cfg, signal);
    for await (const batch of batches(res)) {
      signal.throwIfAborted();
      append(batch);
    }
    if (!clip.complete) throw Error('Playback interrupted. Please retry.');
    if (cache.size >= 4) cache.delete(cache.keys().next().value);
    cache.set(key, clip);
  }

  window.SwarmData = { initial, prefetch, scene, run, rate, thrustRate, duration };
})();
