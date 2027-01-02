/**
 * PureScript Act II Homepage Orchestrator
 * - Synchronizes Hero manifesto rollers, target pills, WebGPU 3D Optical Prism
 *   (purwgsl with automatic Canvas 2D fallback), and the live 11-compiler playground.
 */
(function () {
  'use strict';

  const TARGETS = [
    { id: 'js',     name: 'JavaScript', ecosystem: 'npm',          color: '#f7df1e', gemColor: '#f5c542', rgb: '247, 223, 30' },
    { id: 'erlang', name: 'Erlang',     ecosystem: 'OTP',          color: '#f44b74', gemColor: '#f03e6b', rgb: '244, 75, 116' },
    { id: 'ruby',   name: 'Ruby',       ecosystem: 'RubyGems',     color: '#ef4444', gemColor: '#dc2626', rgb: '239, 68, 68' },
    { id: 'rust',   name: 'Rust',       ecosystem: 'crates.io',    color: '#ff7a3d', gemColor: '#ff6b2c', rgb: '255, 122, 61' },
    { id: 'java',   name: 'Java',       ecosystem: 'Maven / JVM',  color: '#f59e0b', gemColor: '#e89008', rgb: '245, 158, 11' },
    { id: 'scheme', name: 'Scheme',     ecosystem: 'Chez Scheme',  color: '#34d399', gemColor: '#24c488', rgb: '52, 211, 153' },
    { id: 'wgsl',   name: 'WGSL',       ecosystem: 'WebGPU',       color: '#38f8c4', gemColor: '#28e8b4', rgb: '56, 248, 196' },
    { id: 'go',     name: 'Go',         ecosystem: 'Go modules',   color: '#29d3f2', gemColor: '#00c4e8', rgb: '41, 211, 242' },
    { id: 'python', name: 'Python',     ecosystem: 'PyPI',         color: '#4ea8ff', gemColor: '#3b9eff', rgb: '78, 168, 255' },
    { id: 'php',    name: 'PHP',        ecosystem: 'Composer',     color: '#a78bfa', gemColor: '#9b7cf7', rgb: '167, 139, 250' },
    { id: 'dotnet', name: '.NET (C# & F#)', pillName: '.NET', ecosystem: 'NuGet (.NET)', color: '#c86bff', gemColor: '#ba55f7', rgb: '200, 107, 255' },
  ];

  const SHADER_MODES = ['Prism', 'Dispersion', 'Lattice'];
  const CYCLE_MS = 3200;
  const STAGGER_MS = 130;

  let currentIdx = 0;
  let shaderModeIdx = 0;
  let cycleTimer = null;
  let resumeTimer = null;
  let isHoverPaused = false;
  let heroRenderer = null;
  let playgroundCtrl = null;
  let ecoItems = [];
  let langItems = [];

  const heroEl = document.querySelector('.hero');
  const ecoRoller = document.getElementById('ecosystem-roller');
  const langRoller = document.getElementById('language-roller');
  const heroPillsWrap = document.getElementById('hero-target-pills');
  const heroShaderDot = document.getElementById('hero-shader-dot');
  const heroShaderLabel = document.getElementById('hero-shader-label');
  const heroModeBtn = document.getElementById('hero-mode-btn');
  const heroEditBtn = document.getElementById('hero-edit-shader-btn');

  function buildRollerItems(container, field) {
    if (!container) return [];
    container.innerHTML = '';
    return TARGETS.map((target, idx) => {
      const span = document.createElement('span');
      span.className = 'roller-item' + (idx === 0 ? ' is-active' : '');
      span.style.setProperty('--item-color', target.color);
      span.style.setProperty('--item-rgb', target.rgb);
      span.textContent = target[field] + '.';
      container.appendChild(span);
      return span;
    });
  }

  function transitionRoller(items, prevIdx, nextIdx) {
    if (!items.length || prevIdx === nextIdx) return;
    const prevEl = items[prevIdx];
    const nextEl = items[nextIdx];

    items.forEach((el, i) => {
      if (i !== prevIdx && i !== nextIdx) {
        el.classList.remove('is-active', 'is-exiting', 'is-pre-enter');
      }
    });

    nextEl.classList.remove('is-active', 'is-exiting');
    nextEl.classList.add('is-pre-enter');
    void nextEl.offsetHeight;

    prevEl.classList.remove('is-active');
    prevEl.classList.add('is-exiting');

    nextEl.classList.remove('is-pre-enter');
    nextEl.classList.add('is-active');

    setTimeout(() => {
      prevEl.classList.remove('is-exiting');
    }, 620);
  }

  function buildHeroPills() {
    if (!heroPillsWrap) return;
    heroPillsWrap.innerHTML = '';
    TARGETS.forEach((t, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gem-pill' + (idx === 0 ? ' is-active' : '');
      btn.dataset.idx = String(idx);
      btn.style.setProperty('--pill-color', t.color);
      btn.style.setProperty('--pill-rgb', t.rgb);
      btn.innerHTML = `<span class="gem-dot" aria-hidden="true"></span><span>${t.pillName || t.name}</span>`;
      btn.addEventListener('click', () => selectTarget(idx, true, true));
      heroPillsWrap.appendChild(btn);
    });
  }

  function updateHeroTheme(target) {
    if (!heroEl) return;
    heroEl.style.setProperty('--accent', target.color);
    heroEl.style.setProperty('--accent-rgb', target.rgb);
  }

  function updatePageTheme(target) {
    document.documentElement.style.setProperty('--accent', target.color);
    document.documentElement.style.setProperty('--accent-rgb', target.rgb);
  }

  function updateHeroPillStates(idx) {
    document.querySelectorAll('#hero-target-pills .gem-pill').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.idx) === idx);
    });
  }

  function selectTarget(nextIdx, isManual, syncPlayground) {
    const prevIdx = currentIdx;
    const target = TARGETS[nextIdx];
    if (!target) return;
    currentIdx = nextIdx;

    // Auto-cycle only themes the Hero itself so Playground & lower sections never drift out of sync
    updateHeroTheme(target);
    if (isManual) {
      updatePageTheme(target);
    }
    updateHeroPillStates(nextIdx);

    if (syncPlayground && playgroundCtrl) {
      playgroundCtrl.setTarget(target.id, false);
    }

    if (prevIdx !== nextIdx) {
      transitionRoller(ecoItems, prevIdx, nextIdx);
      setTimeout(() => {
        transitionRoller(langItems, prevIdx, nextIdx);
        if (heroRenderer) {
          heroRenderer.setTarget(target.id, target.gemColor, true);
        }
      }, STAGGER_MS);
    } else if (isManual && heroRenderer) {
      heroRenderer.triggerPulse(1.0);
    }

    if (isManual) {
      stopAutoCycle();
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        if (!isHoverPaused) startAutoCycle();
      }, 10000);
    }
  }

  function startAutoCycle() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    stopAutoCycle();
    cycleTimer = setInterval(() => {
      if (isHoverPaused || document.hidden) return;
      const next = (currentIdx + 1) % TARGETS.length;
      selectTarget(next, false, false);
    }, CYCLE_MS);
  }

  function stopAutoCycle() {
    if (cycleTimer) {
      clearInterval(cycleTimer);
      cycleTimer = null;
    }
  }

  function initCopyButtons() {
    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = btn.getAttribute('data-copy');
        try {
          await navigator.clipboard.writeText(text);
          const original = btn.textContent;
          btn.textContent = 'Copied';
          btn.classList.add('is-copied');
          setTimeout(() => {
            btn.textContent = original;
            btn.classList.remove('is-copied');
          }, 1600);
        } catch (_) {}
      });
    });
  }

  async function initHeroCanvas(initial) {
    const canvas = document.getElementById('gem-canvas');
    if (!canvas) return;

    const onAlcoveClick = () => {
      const next = (currentIdx + 1) % TARGETS.length;
      selectTarget(next, true, false);
    };

    if (window.PureScriptHeroWgsl) {
      try {
        heroRenderer = await window.PureScriptHeroWgsl.init(canvas, {
          accent: initial.gemColor,
          targetId: initial.id,
          onAlcoveClick,
        });
      } catch (_) {
        heroRenderer = null;
      }
    }

    if (!heroRenderer && window.PureScriptGems) {
      const gems = window.PureScriptGems.init(canvas, {
        accent: initial.gemColor,
        targetId: initial.id,
        onAlcoveClick,
      });
      heroRenderer = {
        mode: 'canvas2d',
        setTarget: (id, hex, pulse) => gems.setTarget(id, hex, pulse),
        triggerPulse: (v) => gems.triggerPulse(v),
        setMode: () => {},
        setShaderCode: async () => ({ ok: false, error: 'WebGPU unavailable' }),
      };
    }

    if (heroRenderer && heroShaderLabel && heroShaderDot) {
      if (heroRenderer.mode === 'webgpu') {
        heroShaderDot.dataset.mode = 'webgpu';
        heroShaderLabel.textContent = 'Live WebGPU · PureScript -> WGSL (purwgsl)';
        if (heroModeBtn) heroModeBtn.hidden = false;
      } else {
        heroShaderDot.dataset.mode = 'canvas2d';
        heroShaderLabel.textContent = 'Canvas 2D fallback (WebGPU unavailable)';
        if (heroModeBtn) heroModeBtn.hidden = true;
      }
    }
  }

  function initHeroControls() {
    if (heroModeBtn) {
      heroModeBtn.addEventListener('click', () => {
        shaderModeIdx = (shaderModeIdx + 1) % SHADER_MODES.length;
        heroModeBtn.textContent = 'Mode: ' + SHADER_MODES[shaderModeIdx];
        if (heroRenderer && typeof heroRenderer.setMode === 'function') {
          heroRenderer.setMode(shaderModeIdx);
          heroRenderer.triggerPulse(1.0);
        }
      });
    }

    if (heroEditBtn) {
      heroEditBtn.addEventListener('click', () => {
        const pgSection = document.getElementById('playground');
        if (pgSection) pgSection.scrollIntoView({ behavior: 'smooth' });
        if (playgroundCtrl) {
          playgroundCtrl.loadPreset('hero', true);
          setTimeout(() => playgroundCtrl.focusEditor(true), 450);
        }
      });
    }

    const heroTryBtn = document.getElementById('hero-try-btn');
    if (heroTryBtn) {
      heroTryBtn.addEventListener('click', () => {
        if (playgroundCtrl) {
          playgroundCtrl.bootAndCompile();
          setTimeout(() => playgroundCtrl.focusEditor(true), 420);
        }
      });
    }

    document.querySelectorAll('a[href="#playground"]').forEach((link) => {
      if (link === heroTryBtn) return;
      link.addEventListener('click', () => {
        if (playgroundCtrl) {
          playgroundCtrl.bootAndCompile();
          setTimeout(() => playgroundCtrl.focusEditor(true), 420);
        }
      });
    });
  }

  // =========================================================================
  // Formula-driven SVG Benchmark Bar Charts (never hardcoded per row)
  // Computes normalized t in [0, 1] weighted by (max - min) / max, maps to 5
  // fixed bands (green, lime, yellow, orange, red), and excludes partial (a/b)
  // coverage rows from min and default first-row bolding when complete rows exist.
  // =========================================================================
  const BAND_PALETTE = {
    green:  { fill0: '#14523E', fill1: '#30D99B', stroke0: '#28CA90', stroke1: '#63F5BF', glow: '#3AE8A7', text: '#73F7C4' },
    lime:   { fill0: '#2E4A11', fill1: '#90DF2E', stroke0: '#82CE26', stroke1: '#BFF74A', glow: '#A3E635', text: '#BFF74A' },
    yellow: { fill0: '#4F390B', fill1: '#EAB308', stroke0: '#DFAD12', stroke1: '#FDE047', glow: '#FACC15', text: '#FDE047' },
    orange: { fill0: '#54260D', fill1: '#F2802E', stroke0: '#E87622', stroke1: '#FCAF5B', glow: '#FB923C', text: '#FCAF5B' },
    red:    { fill0: '#56181E', fill1: '#F04B4B', stroke0: '#E44B4B', stroke1: '#FF8080', glow: '#F87171', text: '#FF8080' },
  };

  function isPartialRow(row) {
    if (row.partial) return true;
    const m = /\((\d+)\/(\d+)\)/.exec(row.label || '');
    return Boolean(m && Number(m[1]) < Number(m[2]));
  }

  function bandFromValue(v, minVal, maxVal, scale) {
    let t = 0;
    if (maxVal > minVal && maxVal > 0) {
      const deltaWeight = (maxVal - minVal) / maxVal;
      if (scale === 'log') {
        const denom = Math.log10(maxVal) - Math.log10(minVal);
        t = denom > 0 ? ((Math.log10(v) - Math.log10(minVal)) / denom) * deltaWeight : 0;
      } else {
        t = (v - minVal) / maxVal;
      }
    }
    t = Math.max(0, Math.min(1, t));
    if (t < 0.2) return 'green';
    if (t < 0.4) return 'lime';
    if (t < 0.6) return 'yellow';
    if (t < 0.8) return 'orange';
    return 'red';
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderFormulaBarChart(host, cfg) {
    if (!host || !cfg || !Array.isArray(cfg.rows) || cfg.rows.length === 0) return;
    const rows = cfg.rows;
    const scale = cfg.scale || 'linear';
    const uid = cfg.id || 'bc';
    const width = cfg.width || 780;
    const labelW = cfg.labelW || 184;
    const rightPad = cfg.rightPad || 108;
    const plotX = labelW + 14;
    const plotW = width - plotX - rightPad;
    const rowH = cfg.rowH || 34;
    const topPad = 18;
    const bottomPad = 36;
    const height = topPad + rows.length * rowH + bottomPad;

    const completeRows = rows.filter((r) => !isPartialRow(r));
    const minPool = completeRows.length > 0 ? completeRows : rows;
    const minVal = Math.min(...minPool.map((r) => r.value));
    const maxVal = Math.max(...rows.map((r) => r.value));
    const axisMin = cfg.axisMin != null ? cfg.axisMin : (scale === 'log' ? Math.max(1, minVal * 0.45) : 0);
    const axisMax = cfg.axisMax != null ? cfg.axisMax : maxVal * (scale === 'log' ? 1.55 : 1.12);
    const firstCompleteIdx = completeRows.length > 0 ? rows.findIndex((r) => !isPartialRow(r)) : 0;

    const xFor = (val) => {
      if (scale === 'log') {
        const lo = Math.log10(axisMin);
        const hi = Math.log10(axisMax);
        const frac = Math.max(0.02, Math.min(1, (Math.log10(val) - lo) / (hi - lo)));
        return frac * plotW;
      }
      const frac = Math.max(0.02, Math.min(1, val / axisMax));
      return frac * plotW;
    };

    const defs = Object.entries(BAND_PALETTE)
      .map(([name, p]) => `
        <linearGradient id="${uid}-fill-${name}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${p.fill0}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${p.fill1}" stop-opacity="0.52"/>
        </linearGradient>
        <linearGradient id="${uid}-stroke-${name}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${p.stroke0}"/>
          <stop offset="100%" stop-color="${p.stroke1}"/>
        </linearGradient>`)
      .join('');

    const ticks = cfg.ticks || [];
    const axisY = topPad + rows.length * rowH + 6;
    const gridSvg = ticks
      .map((tk) => {
        const gx = plotX + xFor(tk.value);
        return `
          <line x1="${gx.toFixed(1)}" y1="${topPad - 4}" x2="${gx.toFixed(1)}" y2="${axisY}" stroke="#192a3d" stroke-width="0.9"/>
          <text x="${gx.toFixed(1)}" y="${axisY + 18}" text-anchor="middle" font-family="var(--font-mono)" font-size="10.5" fill="#6f8ca8">${escapeXml(tk.label)}</text>`;
      })
      .join('');

    const barsSvg = rows
      .map((row, idx) => {
        const partial = isPartialRow(row);
        const band = bandFromValue(row.value, minVal, maxVal, scale);
        const pal = BAND_PALETTE[band];
        const isBold = row.highlight === true || (!rows.some((r) => r.highlight === true) && !partial && idx === firstCompleteIdx);
        const y = topPad + idx * rowH;
        const barW = Math.max(10, xFor(row.value));
        const barH = rowH - 12;
        const barY = y + 6;
        const textY = y + rowH / 2 + 4;
        const valText = row.display || String(row.value);

        return `
          <line x1="14" y1="${(y + rowH).toFixed(1)}" x2="${width - 14}" y2="${(y + rowH).toFixed(1)}" stroke="#122030" stroke-width="0.8"/>
          <text x="${labelW}" y="${textY.toFixed(1)}" text-anchor="end" font-family="var(--font-sans)" font-size="12" font-weight="${isBold ? '650' : '400'}" fill="${isBold ? '#f8fafc' : '#cbd5e1'}">${escapeXml(row.label)}</text>
          <rect x="${plotX}" y="${barY}" width="${plotW}" height="${barH}" rx="4.5" fill="#09111b" fill-opacity="0.72" stroke="#162738" stroke-width="0.75"/>
          <rect class="svg-bar-rect" x="${plotX + 0.8}" y="${barY + 0.8}" width="${barW.toFixed(1)}" height="${barH - 1.6}" rx="4" fill="url(#${uid}-fill-${band})" stroke="url(#${uid}-stroke-${band})" stroke-width="${isBold ? '1.7' : '1.35'}"/>
          <text x="${(plotX + barW + 10).toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="start" font-family="var(--font-mono)" font-size="11.5" font-weight="${isBold ? '700' : '500'}" fill="${isBold ? pal.text : '#cbd5e1'}">${escapeXml(valText)}</text>`;
      })
      .join('');

    host.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" class="formula-bench-svg" role="img" aria-label="${escapeXml(cfg.ariaLabel || 'Benchmark chart')}">
        <defs>${defs}</defs>
        <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="#080e18" stroke="#1e3245" stroke-width="1"/>
        ${gridSvg}
        <line x1="${plotX}" y1="${topPad - 4}" x2="${plotX}" y2="${axisY}" stroke="#2b4560" stroke-width="1.2"/>
        <line x1="${plotX}" y1="${axisY}" x2="${plotX + plotW}" y2="${axisY}" stroke="#2b4560" stroke-width="1"/>
        <text x="${labelW}" y="${axisY + 18}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="#64748b">${escapeXml(cfg.footerTag || '')}</text>
        ${barsSvg}
      </svg>`;
  }

  const BENCH_SUITES = {
    coreAll: {
      id: 'b-core-all',
      title: 'Cross-Runtime Core Suite (153 pure computational tests)',
      note: 'Log scale, lower is better. Complete 153/153 targets anchor the minimum color; partial rows (151/153) never claim minimum or default bold highlight.',
      scale: 'log',
      axisMin: 5,
      axisMax: 1100,
      footerTag: '153 tests · log scale · ms',
      ariaLabel: 'Cross-runtime core suite timings in milliseconds, log scale, lower is better',
      ticks: [
        { value: 10, label: '10 ms' },
        { value: 30, label: '30 ms' },
        { value: 100, label: '100 ms' },
        { value: 300, label: '300 ms' },
        { value: 1000, label: '1s' },
      ],
      rows: [
        { label: 'purust (Rust)', value: 15.74, display: '15.74 ms' },
        { label: 'gopurs (Go)', value: 23.44, display: '23.44 ms' },
        { label: 'C -O3 (reference)', value: 25.10, display: '25.10 ms', highlight: true },
        { label: 'javapurs (Java 26)', value: 38.16, display: '38.16 ms' },
        { label: 'sharpurs (.NET 11)', value: 38.51, display: '38.51 ms' },
        { label: 'JS FFI imp. (151/153)', value: 67.66, display: '67.66 ms' },
        { label: 'purjs (151/153)', value: 70.25, display: '70.25 ms' },
        { label: 'backend-es (151/153)', value: 226.37, display: '226.37 ms' },
        { label: 'phpurs (151/153)', value: 234.32, display: '234.32 ms' },
        { label: 'purs JS (151/153)', value: 340.71, display: '340.71 ms' },
        { label: 'puruby (Ruby 4.1 YJIT)', value: 346.67, display: '346.67 ms' },
      ],
    },
    coreJs: {
      id: 'b-core-js',
      title: 'JavaScript Runtime Suite (151 stable benchmarks on V8)',
      note: 'Linear scale, lower is better (151/151 matched cases). purjs matches hand-written imperative JS (70.25 ms vs 67.66 ms) with 100% Registry compatibility.',
      scale: 'linear',
      axisMin: 0,
      axisMax: 440,
      footerTag: '151 stable JS tests · ms',
      ariaLabel: 'JavaScript core benchmarks total in milliseconds, lower is better',
      ticks: [
        { value: 0, label: '0' },
        { value: 100, label: '100 ms' },
        { value: 200, label: '200 ms' },
        { value: 300, label: '300 ms' },
        { value: 400, label: '400 ms' },
      ],
      rows: [
        { label: 'Hand-written JS (imp.)', value: 67.66, display: '67.66 ms' },
        { label: 'purjs (PureScript)', value: 70.25, display: '70.25 ms', highlight: true },
        { label: 'Hand-written JS (FP)', value: 115.35, display: '115.35 ms' },
        { label: 'Arista backend-es', value: 226.37, display: '226.37 ms' },
        { label: 'iris JS', value: 285.56, display: '285.56 ms' },
        { label: 'purs official JS', value: 340.71, display: '340.71 ms' },
      ],
    },
    apps: {
      id: 'b-apps',
      title: 'Real Applications Runtime (7 full PureScript apps, total seconds)',
      note: 'Linear scale, lower is better. Includes CST parser, purescript-tidy, b8x (287 integration tests), gopurs (50 packages), and phpurs (20 projects).',
      scale: 'linear',
      axisMin: 0,
      axisMax: 310,
      footerTag: '7 real apps · total s',
      ariaLabel: 'Real application benchmark totals across purust, gopurs, purjs, and official JS',
      ticks: [
        { value: 0, label: '0' },
        { value: 75, label: '75 s' },
        { value: 150, label: '150 s' },
        { value: 225, label: '225 s' },
        { value: 300, label: '300 s' },
      ],
      rows: [
        { label: 'purust (Rust -O3)', value: 43.30, display: '43.30 s (5.4x)' },
        { label: 'gopurs (Go)', value: 48.12, display: '48.12 s (4.9x)' },
        { label: 'purjs (V8 JIT)', value: 196.45, display: '196.45 s' },
        { label: 'purs official JS', value: 235.27, display: '235.27 s' },
      ],
    },
    compile: {
      id: 'b-compile',
      title: 'Frontend Compilation Speed (5 scenarios up to 2,700+ modules)',
      note: 'Linear scale, lower is better. Total across 300-module, 414-module, and 2,711-module real codebases, including 1-file incremental (0.12 s in mu) and shared-module incremental (0.10 s in mu).',
      scale: 'linear',
      axisMin: 0,
      axisMax: 95,
      footerTag: '5 scenarios · total s',
      ariaLabel: 'Frontend compilation times comparing mu Rust, mu Go, iris, and official purs',
      ticks: [
        { value: 0, label: '0' },
        { value: 20, label: '20 s' },
        { value: 40, label: '40 s' },
        { value: 60, label: '60 s' },
        { value: 80, label: '80 s' },
      ],
      rows: [
        { label: 'mu (Rust binary)', value: 2.23, display: '2.23 s (32x)' },
        { label: 'mu (Go binary)', value: 2.98, display: '2.98 s (24x)' },
        { label: 'iris (TAST fork)', value: 10.74, display: '10.74 s (6.7x)' },
        { label: 'purs (TAST fork)', value: 57.71, display: '57.71 s' },
        { label: 'purs (official)', value: 71.94, display: '71.94 s' },
      ],
    },
  };

  const ARCH_STAGES = [
    {
      tag: 'Stage 01 · Declarative PureScript Source',
      note: 'Zero manual loops, zero mutability: pure combinators over immutable arrays.',
      code:
        `<span class="tk-c">-- Clean, high-level PureScript: three composable passes</span>\n` +
        `sumDoubled <span class="tk-o">::</span> <span class="tk-t">Array</span> <span class="tk-t">Int</span> <span class="tk-o">-&gt;</span> <span class="tk-t">Int</span>\n` +
        `sumDoubled xs = foldl (+) <span class="tk-n">0</span> (map (_ * <span class="tk-n">2</span>) (filter (_ &gt; <span class="tk-n">10</span>) xs))`,
    },
    {
      tag: 'Stage 02 · Frontends (purs / mu / iris) -> Typed CoreFn IR',
      note: 'Full types, ADTs, and typeclass dictionaries are preserved in the shared IR (never erased prematurely).',
      code:
        `<span class="tk-c">-- Typed CoreFn / TAST emitted by purs, mu, or iris</span>\n` +
        `sumDoubled <span class="tk-o">::</span> <span class="tk-t">Array</span> <span class="tk-t">Int</span> <span class="tk-o">-&gt;</span> <span class="tk-t">Int</span> =\n` +
        `  <span class="tk-o">\\</span>(xs <span class="tk-o">::</span> <span class="tk-t">Array</span> <span class="tk-t">Int</span>) <span class="tk-o">-&gt;</span>\n` +
        `    Data.Foldable.foldl(foldableArray)(Data.Semiring.add(semiringInt))(<span class="tk-n">0</span>)(\n` +
        `      Data.Functor.map(functorArray)(<span class="tk-o">\\</span>v <span class="tk-o">-&gt;</span> v * <span class="tk-n">2</span>)(Data.Array.filter(<span class="tk-o">\\</span>v <span class="tk-o">-&gt;</span> v &gt; <span class="tk-n">10</span>)(xs)))`,
    },
    {
      tag: 'Stage 03 · Shared Optimizer (purescript-backend-optimizer)',
      note: 'Inlining, monomorphization, and deforestation (eliminating intermediate collections) collapse 3 passes into 1 flat loop.',
      code:
        `<span class="tk-c">-- After PBO inlining + monomorphization + deforestation</span>\n` +
        `<span class="tk-c">-- 0 typeclass dicts · 0 closures · 0 intermediate arrays</span>\n` +
        `loop(xs <span class="tk-o">::</span> <span class="tk-t">Array</span> <span class="tk-t">Int</span>): acc = <span class="tk-n">0</span> <span class="tk-k">for</span> x <span class="tk-k">in</span> xs <span class="tk-k">if</span> x &gt; <span class="tk-n">10</span> { acc = acc + (x * <span class="tk-n">2</span>) }`,
    },
    {
      tag: 'Stage 04 · Flat Target Code (purjs JS & purust Rust)',
      note: 'Every backend emits idiomatic, zero-allocation loops tailored to its target runtime.',
      code:
        `<span class="tk-c">// JavaScript (purjs, V8-friendly)                // Rust (purust, zero-GC native)</span>\n` +
        `<span class="tk-k">export const</span> sumDoubled = (xs) =&gt; {              <span class="tk-k">pub fn</span> sum_doubled(xs: &amp;[<span class="tk-t">i32</span>]) -&gt; <span class="tk-t">i32</span> {\n` +
        `  <span class="tk-k">let</span> acc = <span class="tk-n">0</span>;                                     <span class="tk-k">let mut</span> acc: <span class="tk-t">i32</span> = <span class="tk-n">0</span>;\n` +
        `  <span class="tk-k">for</span> (<span class="tk-k">let</span> i = <span class="tk-n">0</span>; i &lt; xs.length; i++) {            <span class="tk-k">for</span> &amp;x <span class="tk-k">in</span> xs {\n` +
        `    <span class="tk-k">const</span> x = xs[i];                                 <span class="tk-k">if</span> x &gt; <span class="tk-n">10</span> { acc = acc.wrapping_add(x.wrapping_mul(<span class="tk-n">2</span>)); }\n` +
        `    <span class="tk-k">if</span> (x &gt; <span class="tk-n">10</span>) acc = (acc + ((x * <span class="tk-n">2</span>) | <span class="tk-n">0</span>)) | <span class="tk-n">0</span>;   }\n` +
        `  }                                                acc\n` +
        `  <span class="tk-k">return</span> acc;                                    }\n` +
        `};`,
    },
  ];

  function initInteractiveSections() {
    // 1. Interactive Architecture Pipeline Stage Inspector
    const stageBtns = document.querySelectorAll('#arch-pipeline [data-arch-stage]');
    const stageTag = document.getElementById('arch-stage-tag');
    const stageNote = document.getElementById('arch-stage-note');
    const stageCode = document.getElementById('arch-stage-code');

    function showArchStage(idx) {
      const st = ARCH_STAGES[idx] || ARCH_STAGES[0];
      stageBtns.forEach((b) => {
        const active = Number(b.dataset.archStage) === idx;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (stageTag) stageTag.textContent = st.tag;
      if (stageNote) stageNote.textContent = st.note;
      if (stageCode) stageCode.innerHTML = st.code;
    }

    if (stageBtns.length) {
      showArchStage(0);
      stageBtns.forEach((btn) => {
        btn.addEventListener('click', () => showArchStage(Number(btn.dataset.archStage)));
      });
    }

    // 3. Interactive Architecture Benchmark Explorer
    const benchHost = document.getElementById('arch-bench-chart');
    const benchTitle = document.getElementById('arch-bench-title');
    const benchNote = document.getElementById('arch-bench-note');
    const benchTabs = document.querySelectorAll('#arch-bench-tabs [data-bench-key]');

    function showBench(key) {
      const suite = BENCH_SUITES[key] || BENCH_SUITES.coreAll;
      benchTabs.forEach((b) => {
        const active = b.dataset.benchKey === key;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (benchTitle) benchTitle.textContent = suite.title;
      if (benchNote) benchNote.textContent = suite.note;
      renderFormulaBarChart(benchHost, suite);
    }

    if (benchHost && benchTabs.length) {
      showBench('coreAll');
      benchTabs.forEach((btn) => {
        btn.addEventListener('click', () => showBench(btn.dataset.benchKey));
      });
    }

    // 4. Interactive Install Tabs
    const installTabs = document.querySelectorAll('#install-tabs [data-install-tab]');
    const installPanes = document.querySelectorAll('[data-install-pane]');
    if (installTabs.length && installPanes.length) {
      installTabs.forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.installTab;
          installTabs.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          installPanes.forEach((pane) => {
            pane.hidden = pane.dataset.installPane !== key;
          });
        });
      });
    }

    // 5. "Try in Playground" jump buttons across Platforms & Features
    document.querySelectorAll('[data-try-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetId = btn.getAttribute('data-try-preset');
        const targetId = btn.getAttribute('data-try-target') || undefined;
        const pgSection = document.getElementById('playground');
        if (pgSection) pgSection.scrollIntoView({ behavior: 'smooth' });
        if (playgroundCtrl && presetId) {
          playgroundCtrl.loadPreset(presetId, true, targetId);
          setTimeout(() => playgroundCtrl.focusEditor(true), 460);
        }
      });
    });
  }

  function init() {
    ecoItems = buildRollerItems(ecoRoller, 'ecosystem');
    langItems = buildRollerItems(langRoller, 'name');
    buildHeroPills();

    const initial = TARGETS[0];
    updateHeroTheme(initial);
    updatePageTheme(initial);

    if (window.PureScriptPlayground) {
      playgroundCtrl = window.PureScriptPlayground.init({
        onTargetChange: (targetId, isManual) => {
          const idx = TARGETS.findIndex((t) => t.id === targetId);
          if (idx >= 0) selectTarget(idx, isManual, false);
        },
        onApplyHeroShader: async (wgsl, layoutJs) => {
          if (heroRenderer && typeof heroRenderer.setShaderCode === 'function') {
            return heroRenderer.setShaderCode(wgsl, layoutJs);
          }
          return { ok: false, error: 'WebGPU hero renderer not active' };
        },
      });
    }

    initHeroCanvas(initial);
    initHeroControls();
    initInteractiveSections();

    const pauseZone = document.querySelector('.hero-copy');
    if (pauseZone) {
      pauseZone.addEventListener('pointerenter', () => { isHoverPaused = true; });
      pauseZone.addEventListener('pointerleave', () => { isHoverPaused = false; });
    }

    initCopyButtons();
    startAutoCycle();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
