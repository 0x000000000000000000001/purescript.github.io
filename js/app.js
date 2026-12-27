/**
 * PureScript Act II Homepage Orchestrator
 * - Synchronizes Hero manifesto rollers, target pills, WebGPU 3D Optical Prism
 *   (purwgsl with automatic Canvas 2D fallback), and the live 8-compiler playground.
 */
(function () {
  'use strict';

  const TARGETS = [
    { id: 'js',     name: 'JavaScript', ecosystem: 'npm',         color: '#f7df1e', gemColor: '#f5c542', rgb: '247, 223, 30' },
    { id: 'erlang', name: 'Erlang',     ecosystem: 'OTP',         color: '#f44b74', gemColor: '#f03e6b', rgb: '244, 75, 116' },
    { id: 'rust',   name: 'Rust',       ecosystem: 'crates.io',   color: '#ff7a3d', gemColor: '#ff6b2c', rgb: '255, 122, 61' },
    { id: 'scheme', name: 'Scheme',     ecosystem: 'Chez Scheme', color: '#34d399', gemColor: '#24c488', rgb: '52, 211, 153' },
    { id: 'wgsl',   name: 'WGSL',       ecosystem: 'WebGPU',      color: '#38f8c4', gemColor: '#28e8b4', rgb: '56, 248, 196' },
    { id: 'go',     name: 'Go',         ecosystem: 'Go modules',  color: '#29d3f2', gemColor: '#00c4e8', rgb: '41, 211, 242' },
    { id: 'python', name: 'Python',     ecosystem: 'PyPI',        color: '#4ea8ff', gemColor: '#3b9eff', rgb: '78, 168, 255' },
    { id: 'php',    name: 'PHP',        ecosystem: 'Composer',    color: '#a78bfa', gemColor: '#9b7cf7', rgb: '167, 139, 250' },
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
      btn.innerHTML = `<span class="gem-dot" aria-hidden="true"></span><span>${t.name}</span>`;
      btn.addEventListener('click', () => selectTarget(idx, true, true));
      heroPillsWrap.appendChild(btn);
    });
  }

  function updateGlobalTheme(target) {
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

    updateGlobalTheme(target);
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
      heroRenderer.triggerPulse(1.18);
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

  function init() {
    ecoItems = buildRollerItems(ecoRoller, 'ecosystem');
    langItems = buildRollerItems(langRoller, 'name');
    buildHeroPills();

    const initial = TARGETS[0];
    updateGlobalTheme(initial);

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
