/* Display the last measured sample, never extrapolate from the vessel's trajectory. */
(() => {
  const $ = id => document.getElementById(id);
  const rate = window.SwarmData.thrustRate;
  const windowSize = 12 * rate;
  let previousClip, previousVessel, previousIndex;

  function arrow(x, value) {
    if (!value) return '';
    const y = 91 - value * 1.8;
    const width = Math.min(4, Math.abs(value));
    const head = Math.sign(value) * Math.min(5, Math.abs(value));
    return `M${x} 91 V${y} m${-width} ${head} l${width} ${-head} l${width} ${head}`;
  }

  function history(rows, index, column) {
    let path = '';
    for (let i = Math.max(0, index - windowSize); i <= index; i++) {
      const x = 197 - (index - i) * 174 / windowSize;
      const y = 38 - rows[i][column] * 30 / 24;
      path += (path ? 'L' : 'M') + x + ' ' + y;
    }
    return path;
  }

  window.drawThrust = (clip, id, seconds) => {
    const index = Math.floor(seconds * rate);
    if (clip === previousClip && id === previousVessel && index === previousIndex) return;
    previousClip = clip;
    previousVessel = id;
    previousIndex = index;
    const rows = clip?.thrust;
    const missing = !!clip && !rows;
    $('no-thrust').hidden = !missing;
    document.querySelector('.instrument .history').hidden = missing;
    for (const [side, offset, x] of [['port', 0, 59], ['starboard', 1, 141]]) {
      const column = (id - 1) * 2 + offset;
      const value = rows?.[index]?.[column] ?? 0;
      $(side).textContent = missing ? '\u2014' : String(value);
      $(side + '-vector').setAttribute('d', arrow(x, value));
      $(side + '-line').setAttribute('d', rows ? history(rows, index, column) : '');
    }
  };
})();
