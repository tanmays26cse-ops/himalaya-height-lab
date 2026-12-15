(() => {
  const $ = id => document.getElementById(id);
  const ui = {
    before: $('before-file'), after: $('after-file'), size: $('cell-size'),
    threshold: $('threshold'), canvas: $('change-map'), status: $('file-state'),
    inspect: $('cell-inspect'), stream: $('stream-button'), progress: $('stream-progress')
  };
  const ctx = ui.canvas.getContext('2d');
  let baseline = null, survey = null, live = null, received = null;
  let baselineName = 'Example baseline', surveyName = 'Example survey';
  let cursor = 0, timer = null;
  const fmt = value => Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
  const blankLike = grid => grid.map(row => row.map(() => null));

  function makeExample() {
    const before = [], after = [], rows = 32, cols = 48;
    for (let y = 0; y < rows; y++) {
      const beforeRow = [], afterRow = [];
      for (let x = 0; x < cols; x++) {
        const hill = 1500 + 20*x + 7*y
          + 420*Math.exp(-(((x-17)/10)**2 + ((y-14)/9)**2))
          + 230*Math.exp(-(((x-37)/7)**2 + ((y-24)/8)**2));
        const erosion = -2.4*Math.exp(-(((x-29)/5)**2 + ((y-15)/4)**2));
        const deposit = 1.4*Math.exp(-(((x-34)/4)**2 + ((y-21)/3)**2));
        beforeRow.push(hill);
        afterRow.push(hill + erosion + deposit);
      }
      before.push(beforeRow);
      after.push(afterRow);
    }
    return [before, after];
  }

  function parseCSV(text) {
    const rows = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(Boolean)
      .map(line => line.split(',').map(value => {
        const v = value.trim();
        if (!v || /^nan$/i.test(v) || /^nodata$/i.test(v)) return null;
        const n = Number(v);
        if (!Number.isFinite(n)) throw new Error('CSV must contain numbers, blanks, NaN, or NoData values.');
        return n;
      }));
    if (!rows.length || !rows[0].length) throw new Error('The selected CSV is empty.');
    const cols = rows[0].length;
    if (rows.some(row => row.length !== cols)) throw new Error('Every CSV row must have the same number of columns.');
    if (rows.length * cols > 150000) throw new Error('For this browser demo, use grids with at most 150,000 cells.');
    return rows;
  }

  function setStatus(message, error = false) {
    ui.status.textContent = message;
    ui.status.classList.toggle('error', error);
  }

  function resetFeed(message = 'Feed reset. Ready to replay survey cells.') {
    if (timer) clearInterval(timer);
    timer = null;
    cursor = 0;
    live = survey ? blankLike(survey) : null;
    received = survey ? survey.map(row => row.map(() => false)) : null;
    ui.stream.textContent = 'Start simulated feed';
    ui.progress.value = 0;
    drawComparison();
    setStatus(message);
  }

  function drawComparison() {
    if (!baseline || !survey || !live || !received) return false;
    const rows = baseline.length, cols = baseline[0].length, total = rows * cols;
    if (survey.length !== rows || survey[0].length !== cols) {
      setStatus('Baseline and survey grids must have matching rows and columns.', true);
      return false;
    }
    const cellSize = Number(ui.size.value);
    if (!(cellSize > 0)) {
      setStatus('Cell width must be greater than zero.', true);
      return false;
    }
    const threshold = Math.max(0, Number(ui.threshold.value) || 0);
    const diffs = [];
    let sum = 0, changed = 0, scale = 1, min = Infinity, max = -Infinity;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const b = baseline[y][x], h = live[y][x];
      if (b == null || h == null) continue;
      const d = h - b;
      diffs.push({x, y, d});
      sum += d;
      scale = Math.max(scale, Math.abs(d));
      min = Math.min(min, d);
      max = Math.max(max, d);
      if (Math.abs(d) > threshold) changed++;
    }
    ui.canvas.width = cols;
    ui.canvas.height = rows;
    ctx.clearRect(0, 0, cols, rows);
    for (const cell of diffs) {
      const neutral = [137,151,142], lower = [69,174,196], higher = [233,137,91];
      const end = cell.d < 0 ? lower : higher;
      const t = Math.min(1, Math.abs(cell.d) / scale);
      ctx.fillStyle = `rgb(${neutral.map((v,i)=>Math.round(v+(end[i]-v)*t)).join(',')})`;
      ctx.fillRect(cell.x, cell.y, 1, 1);
    }
    $('count-value').textContent = fmt(diffs.length);
    $('total-cells').textContent = `of ${fmt(total)} survey cells`;
    $('mean-value').textContent = diffs.length ? `${sum/diffs.length >= 0 ? '+' : ''}${fmt(sum/diffs.length)} m` : '—';
    $('area-value').textContent = `${fmt(changed * cellSize * cellSize)} m²`;
    $('legend-min').textContent = diffs.length ? `${fmt(min)} m` : '—';
    $('legend-max').textContent = diffs.length ? `${max >= 0 ? '+' : ''}${fmt(max)} m` : '—';
    $('grid-label').textContent = `${cols} × ${rows} CELLS · ${fmt(diffs.length)} RECEIVED`;
    ui.progress.max = total;
    ui.progress.value = cursor;
    ui.canvas.setAttribute('aria-label', `Live difference map: ${diffs.length} of ${total} survey cells received. Blue means lower, muted gray is within threshold, and orange means higher.`);
    return true;
  }

  function gridSize() { return survey ? survey.length * survey[0].length : 0; }

  function startOrPauseFeed() {
    if (!baseline || !survey) {
      setStatus('Load a baseline and survey snapshot first.', true);
      return;
    }
    if (baseline.length !== survey.length || baseline[0].length !== survey[0].length) {
      setStatus('Baseline and survey grids must have matching rows and columns.', true);
      return;
    }
    if (timer) {
      clearInterval(timer);
      timer = null;
      ui.stream.textContent = 'Resume simulated feed';
      setStatus(`Feed paused at ${fmt(cursor)} of ${fmt(gridSize())} cells.`);
      return;
    }
    if (cursor >= gridSize()) resetFeed('Feed reset. Starting replay again.');
    ui.stream.textContent = 'Pause feed';
    setStatus('Simulated survey replay running.');
    let ticks = 0;
    timer = setInterval(() => {
      const cols = survey[0].length;
      for (let batch = 0; batch < 32 && cursor < gridSize(); batch++, cursor++) {
        const y = Math.floor(cursor / cols), x = cursor % cols;
        live[y][x] = survey[y][x];
        received[y][x] = true;
      }
      if (!drawComparison()) {
        clearInterval(timer);
        timer = null;
        return;
      }
      ticks++;
      if (ticks % 8 === 0) setStatus(`Simulated feed: ${fmt(cursor)} of ${fmt(gridSize())} cells received.`);
      if (cursor >= gridSize()) {
        clearInterval(timer);
        timer = null;
        ui.stream.textContent = 'Replay simulated feed';
        setStatus('Replay complete. The survey grid is fully compared with the baseline.');
      }
    }, 100);
  }

  async function loadGrid(input, which) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const grid = parseCSV(await file.text());
      if (which === 'baseline') { baseline = grid; baselineName = file.name; }
      else { survey = grid; surveyName = file.name; }
      if (baseline && survey && (baseline.length !== survey.length || baseline[0].length !== survey[0].length)) {
        setStatus('These grids have different shapes. Align them and export matching rows and columns.', true);
        return;
      }
      resetFeed(`${file.name} loaded. Start the simulated feed to replay its cells.`);
      if (baseline && survey) $('grid-label').textContent = `${survey[0].length} × ${survey.length} · ${baselineName} / ${surveyName}`;
    } catch (error) {
      setStatus(error.message || 'Could not read that CSV file.', true);
    }
  }

  function loadDemo() {
    if (timer) clearInterval(timer);
    timer = null;
    [baseline, survey] = makeExample();
    baselineName = 'Example baseline';
    surveyName = 'Example survey';
    ui.size.value = '10';
    ui.threshold.value = '0.5';
    resetFeed('Demo ready. Start simulated feed to watch survey cells arrive.');
  }

  $('demo-button').addEventListener('click', loadDemo);
  ui.stream.addEventListener('click', startOrPauseFeed);
  $('reset-button').addEventListener('click', () => resetFeed());
  ui.before.addEventListener('change', () => loadGrid(ui.before, 'baseline'));
  ui.after.addEventListener('change', () => loadGrid(ui.after, 'survey'));
  ui.threshold.addEventListener('input', drawComparison);
  ui.size.addEventListener('input', drawComparison);
  ui.canvas.addEventListener('click', event => {
    if (!baseline || !live || !received) return;
    const rect = ui.canvas.getBoundingClientRect();
    const x = Math.min(baseline[0].length-1, Math.floor((event.clientX-rect.left)/rect.width*ui.canvas.width));
    const y = Math.min(baseline.length-1, Math.floor((event.clientY-rect.top)/rect.height*ui.canvas.height));
    const label = ui.inspect.children[0], deltaLabel = ui.inspect.children[1], b = baseline[y][x], h = live[y][x];
    if (!received[y][x]) { label.textContent = `Cell row ${y+1}, column ${x+1} · Awaiting reading`; deltaLabel.textContent = ''; return; }
    if (b == null || h == null) { label.textContent = `Cell row ${y+1}, column ${x+1} · NoData`; deltaLabel.textContent = ''; return; }
    const d = h - b;
    label.innerHTML = `Cell <strong>row ${y+1}, column ${x+1}</strong> · baseline ${fmt(b)} m · live ${fmt(h)} m`;
    deltaLabel.className = 'delta';
    deltaLabel.style.color = d < 0 ? 'var(--blue)' : d > 0 ? 'var(--orange)' : 'var(--stable)';
    deltaLabel.textContent = `${d >= 0 ? '+' : ''}${fmt(d)} m`;
  });
  loadDemo();
})();
