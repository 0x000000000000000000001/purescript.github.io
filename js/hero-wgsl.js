/**
 * PureScript Act II Hero: Real-Time 3D WebGPU Optical Prism Controller
 *
 * Mounts the purwgsl-compiled PureScript fragment shader (`hero/prism.wgsl` +
 * `hero/prism.layout.js`) onto the hero `<canvas>`, with:
 * - Zero external dependencies, DPR capped at 2.0, IntersectionObserver auto-pause
 * - Exponential interpolation for target accent RGB, mouse 3D parallax, and energy pulse
 * - Live shader hot-swapping (`setShaderCode(wgsl, layoutJs)`) for playground integration
 * - Automatic, seamless Canvas 2D fallback via `window.PureScriptGems.init` whenever
 *   WebGPU is unavailable or shader compilation/pipeline creation fails
 */
(function () {
  'use strict';

  const ASSET_VERSION = (() => {
    try {
      const s = document.currentScript;
      if (s && s.src) return new URL(s.src, document.baseURI).searchParams.get('v') || '';
    } catch (_) {}
    return '';
  })();

  const SPECTRUM_MODES = ['ClassicPrism', 'DispersionWave', 'LatticeForge'];

  // Physical rainbow dispersion order (warm top -> cool bottom, ROYGBIV):
  // 0 Erlang | 1 Rust | 2 JS | 3 Scheme | 4 WGSL | 5 Go | 6 Python | 7 PHP
  const TARGET_SPECTRUM_ACCENTS = [
    [0.94, 0.24, 0.42], // 0 Erlang Crimson
    [1.00, 0.42, 0.17], // 1 Rust Ember
    [0.96, 0.77, 0.26], // 2 JavaScript Gold
    [0.14, 0.77, 0.53], // 3 Scheme Emerald
    [0.16, 0.91, 0.71], // 4 WGSL Mint
    [0.00, 0.77, 0.91], // 5 Go Cyan
    [0.23, 0.62, 1.00], // 6 Python Azure
    [0.61, 0.49, 0.97], // 7 PHP Violet
  ];

  // Smooth C2 3-pole attack-decay envelope constants for luminous optical pulse:
  // ramps smoothly UP over ~150 ms with zero 1-frame step jump, then decays smoothly over ~600 ms.
  const PULSE_DECAY_RATE = 3.5;
  const PULSE_ATTACK_RATE = 22.0;
  const PULSE_PEAK_NORM = 1.6013;

  const TARGET_INDEX_MAP = {
    erlang: 0,
    purerl: 0,
    ruby: 0,
    rb: 0,
    puruby: 0,
    rails: 0,
    rust: 1,
    purust: 1,
    java: 1,
    javapurs: 1,
    jvm: 1,
    js: 2,
    javascript: 2,
    purjs: 2,
    scheme: 3,
    chez: 3,
    wgsl: 4,
    purwgsl: 4,
    gpu: 4,
    go: 5,
    gopurs: 5,
    python: 6,
    pypurs: 6,
    cpp: 6,
    php: 7,
    phpurs: 7,
    lua: 7,
    dotnet: 7,
    csharp: 7,
    cs: 7,
    fsharp: 7,
    fs: 7,
    sharpurs: 7,
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function resolveAssetUrl(pathOrUrl) {
    try {
      const u = new URL(pathOrUrl, document.baseURI);
      if (ASSET_VERSION && (u.protocol === 'http:' || u.protocol === 'https:') && !u.searchParams.has('v')) {
        u.searchParams.set('v', ASSET_VERSION);
      }
      return u.href;
    } catch (_) {
      return pathOrUrl;
    }
  }

  function resolveTargetIndex(id, fallbackIdx) {
    if (typeof id === 'number' && Number.isFinite(id)) {
      return ((Math.round(id) % 8) + 8) % 8;
    }
    if (typeof id === 'string') {
      const key = id.trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(TARGET_INDEX_MAP, key)) {
        return TARGET_INDEX_MAP[key];
      }
      if (key.length > 0) {
        let h = 0;
        for (let i = 0; i < key.length; i++) {
          h = (h * 31 + key.charCodeAt(i)) | 0;
        }
        return ((h % 8) + 8) % 8;
      }
    }
    return typeof fallbackIdx === 'number' ? fallbackIdx : 0;
  }

  function resolveModeIndex(mode) {
    if (typeof mode === 'number' && Number.isFinite(mode)) {
      return ((Math.floor(mode) % SPECTRUM_MODES.length) + SPECTRUM_MODES.length) % SPECTRUM_MODES.length;
    }
    if (typeof mode === 'string') {
      const idx = SPECTRUM_MODES.findIndex(
        (m) => m.toLowerCase() === mode.trim().toLowerCase()
      );
      if (idx >= 0) return idx;
    }
    if (mode && typeof mode.tag === 'string') {
      const idx = SPECTRUM_MODES.indexOf(mode.tag);
      if (idx >= 0) return idx;
    }
    return 0;
  }

  function parseColorToVec3(color, fallback) {
    const def = fallback || [0.96, 0.77, 0.26];
    if (!color) return def.slice();
    if (Array.isArray(color) && color.length >= 3) {
      const scale = Math.max(color[0], color[1], color[2]) > 1.0 ? 1 / 255 : 1;
      return [
        clamp(Number(color[0]) * scale, 0, 1),
        clamp(Number(color[1]) * scale, 0, 1),
        clamp(Number(color[2]) * scale, 0, 1),
      ];
    }
    if (typeof color === 'string') {
      const s = color.trim();
      const hexMatch = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (hexMatch) {
        let hex = hexMatch[1];
        if (hex.length === 3) {
          hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        }
        const n = parseInt(hex, 16);
        return [
          ((n >> 16) & 255) / 255,
          ((n >> 8) & 255) / 255,
          (n & 255) / 255,
        ];
      }
      const rgbMatch = s.match(/rgba?\s*\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
      if (rgbMatch) {
        return [
          clamp(parseFloat(rgbMatch[1]) / 255, 0, 1),
          clamp(parseFloat(rgbMatch[2]) / 255, 0, 1),
          clamp(parseFloat(rgbMatch[3]) / 255, 0, 1),
        ];
      }
    }
    if (typeof color === 'object' && typeof color.r === 'number') {
      const scale = Math.max(color.r, color.g, color.b) > 1.0 ? 1 / 255 : 1;
      return [
        clamp(color.r * scale, 0, 1),
        clamp(color.g * scale, 0, 1),
        clamp(color.b * scale, 0, 1),
      ];
    }
    return def.slice();
  }

  async function loadLayoutModule(layoutJsOrObj, fallbackMod) {
    if (!layoutJsOrObj) return fallbackMod;
    if (typeof layoutJsOrObj === 'object' && typeof layoutJsOrObj.packParams === 'function') {
      return layoutJsOrObj;
    }
    if (typeof layoutJsOrObj === 'string') {
      const trimmed = layoutJsOrObj.trim();
      // Treat strings that look like URLs/paths as direct imports; otherwise Blob ESM source
      if (
        !trimmed.includes('\n') &&
        !trimmed.includes('export ') &&
        (trimmed.endsWith('.js') || trimmed.endsWith('.mjs'))
      ) {
        return import(resolveAssetUrl(trimmed));
      }
      const blob = new Blob([layoutJsOrObj], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      try {
        return await import(blobUrl);
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    }
    return fallbackMod;
  }

  function createFallbackController(canvas, options, urls, reason) {
    let modeIdx = resolveModeIndex(options && options.mode);
    let currentTargetId = (options && options.targetId) || 'js';
    let gems = null;

    if (window.PureScriptGems && typeof window.PureScriptGems.init === 'function') {
      gems = window.PureScriptGems.init(canvas, options || {});
    }

    return {
      mode: 'canvas2d',
      setTarget(id, hexColor, pulse) {
        currentTargetId = id || currentTargetId;
        if (gems && typeof gems.setTarget === 'function') {
          gems.setTarget(id, hexColor, pulse);
        }
      },
      triggerPulse(intensity) {
        if (gems && typeof gems.triggerPulse === 'function') {
          gems.triggerPulse(typeof intensity === 'number' ? intensity : 1.0);
        }
      },
      async setShaderCode() {
        return {
          ok: false,
          error: 'WebGPU is not active (running Canvas 2D fallback)',
          errors: [],
        };
      },
      getSourceInfo() {
        return {
          mode: 'canvas2d',
          fallbackReason: reason || null,
          wgslUrl: urls.wgslUrl,
          layoutUrl: urls.layoutUrl,
          sourceUrl: urls.sourceUrl,
          targetId: currentTargetId,
          spectrumMode: SPECTRUM_MODES[modeIdx],
          spectrumModeIndex: modeIdx,
          spectrumModes: SPECTRUM_MODES.slice(),
          isCustomShader: false,
          wgslLines: 0,
          wgslBytes: 0,
          paramsStride: 0,
        };
      },
      setMode(idx) {
        modeIdx = resolveModeIndex(idx);
        if (gems && typeof gems.triggerPulse === 'function') {
          gems.triggerPulse(0.75);
        }
      },
      destroy() {
        if (gems) {
          gems.visible = false;
          if (typeof gems.destroy === 'function') {
            gems.destroy();
          }
          gems = null;
        }
      },
    };
  }

  async function compileAndBuildPipeline(device, format, wgslCode, layoutMod) {
    if (!wgslCode || typeof wgslCode !== 'string') {
      return { ok: false, error: 'Empty WGSL shader code', errors: [] };
    }
    if (!layoutMod || !layoutMod.LAYOUT || !layoutMod.LAYOUT.Params || typeof layoutMod.packParams !== 'function') {
      return { ok: false, error: 'Invalid layout module (missing LAYOUT.Params or packParams)', errors: [] };
    }

    const shaderMeta = layoutMod.SHADER || {};
    const vertexEntryPoint = shaderMeta.vertexEntryPoint || 'vs_main';
    const fragmentEntryPoint = shaderMeta.fragmentEntryPoint || 'fs_main';

    const shaderModule = device.createShaderModule({
      label: 'PureScript PrismHero WGSL',
      code: wgslCode,
    });

    const info = await shaderModule.getCompilationInfo();
    const errors = [];
    const warnings = [];
    for (let i = 0; i < info.messages.length; i++) {
      const m = info.messages[i];
      const entry = {
        type: m.type,
        lineNum: m.lineNum,
        linePos: m.linePos,
        message: m.message,
      };
      if (m.type === 'error') errors.push(entry);
      else if (m.type === 'warning') warnings.push(entry);
    }

    if (errors.length > 0) {
      const summary = errors
        .map((e) => `L${e.lineNum}:${e.linePos} ${e.message}`)
        .join('; ');
      return { ok: false, error: summary, errors, warnings };
    }

    const pipeline = await device.createRenderPipelineAsync({
      label: 'PureScript PrismHero Pipeline',
      layout: 'auto',
      vertex: {
        module: shaderModule,
        entryPoint: vertexEntryPoint,
      },
      fragment: {
        module: shaderModule,
        entryPoint: fragmentEntryPoint,
        targets: [{ format }],
      },
      primitive: {
        topology: 'triangle-list',
      },
    });

    const stride = layoutMod.LAYOUT.Params.stride || 48;
    const bufferSize = Math.max(16, Math.ceil(stride / 16) * 16);

    return {
      ok: true,
      pipeline,
      stride,
      bufferSize,
      warnings,
      shaderMeta,
    };
  }

  async function initWebGpuHero(canvas, options, urls) {
    if (typeof navigator === 'undefined' || !navigator.gpu) {
      return { ok: false, reason: 'navigator.gpu unavailable' };
    }

    // Request WebGPU adapter and device BEFORE acquiring canvas context
    let adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      adapter = await navigator.gpu.requestAdapter();
    }
    if (!adapter) {
      return { ok: false, reason: 'No WebGPU adapter available' };
    }

    const device = await adapter.requestDevice();
    if (!device) {
      return { ok: false, reason: 'Failed to request WebGPU device' };
    }

    const format = navigator.gpu.getPreferredCanvasFormat();

    // Fetch WGSL shader + generated layout bridge in parallel
    let wgslCode;
    let layoutMod;
    try {
      const [wgslResp, loadedLayout] = await Promise.all([
        fetch(urls.wgslUrl).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status} fetching ${urls.wgslUrl}`);
          return r.text();
        }),
        import(urls.layoutUrl),
      ]);
      wgslCode = wgslResp;
      layoutMod = loadedLayout;
    } catch (err) {
      try {
        device.destroy();
      } catch (_) {}
      return { ok: false, reason: `Asset load failed: ${err && err.message ? err.message : err}` };
    }

    // Compile shader and build render pipeline BEFORE touching canvas.getContext('webgpu')
    // so any WGSL error leaves the canvas pristine for Canvas 2D fallback!
    let built;
    try {
      built = await compileAndBuildPipeline(device, format, wgslCode, layoutMod);
    } catch (err) {
      try {
        device.destroy();
      } catch (_) {}
      return { ok: false, reason: `Pipeline creation failed: ${err && err.message ? err.message : err}` };
    }

    if (!built.ok) {
      try {
        device.destroy();
      } catch (_) {}
      return { ok: false, reason: `WGSL compile error: ${built.error}` };
    }

    const context = canvas.getContext('webgpu');
    if (!context) {
      try {
        device.destroy();
      } catch (_) {}
      return { ok: false, reason: 'canvas.getContext("webgpu") returned null' };
    }

    context.configure({
      device,
      format,
      alphaMode: 'opaque',
    });

    // Allocate uniform buffer and bind group
    let paramsBuffer = device.createBuffer({
      label: 'PrismHero Params Uniform',
      size: built.bufferSize,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    let bindGroup = device.createBindGroup({
      layout: built.pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: paramsBuffer } }],
    });

    let activePipeline = built.pipeline;
    let activeLayoutMod = layoutMod;
    let activeWgsl = wgslCode;
    let activeStride = built.stride;
    let activeBufferSize = built.bufferSize;
    let stagingBytes = new Uint8Array(activeBufferSize);
    let stagingView = new DataView(stagingBytes.buffer);
    let isCustomShader = false;

    const motionQuery =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = Boolean(motionQuery && motionQuery.matches);

    const initialAccent = parseColorToVec3(options && options.accent, [0.96, 0.77, 0.26]);
    const nowInit = performance.now();
    const state = {
      destroyed: false,
      visible: true,
      tabHidden: document.hidden,
      rafId: 0,
      width: 1,
      height: 1,
      dpr: 1,
      elapsed: 0,
      lastNow: nowInit,
      lastAutoPulse: nowInit,
      targetId: (options && options.targetId) || 'js',
      targetIdx: resolveTargetIndex(options && options.targetId, 2),
      modeIdx: resolveModeIndex(options && options.mode),
      currentAccent: initialAccent.slice(),
      goalAccent: initialAccent.slice(),
      pulse: reducedMotion ? 0.35 : 0.0,
      pulseDrive: reducedMotion ? 0.0 : 0.85 * PULSE_PEAK_NORM,
      pulseStage1: 0.0,
      mouse: [0, 0],
      goalMouse: [0, 0],
      pointerActive: false,
      onCrystalClick: (options && (options.onCrystalClick || options.onAlcoveClick)) || null,
    };

    function triggerPulseEnvelope(strength) {
      const clamped = clamp(typeof strength === 'number' ? strength : 1.0, 0.1, 1.8);
      state.pulseDrive = Math.max(state.pulseDrive, clamped * PULSE_PEAK_NORM);
      state.lastAutoPulse = performance.now();
    }

    const onUncapturedError = (ev) => {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[PureScriptHeroWgsl] WebGPU error:', ev && ev.error ? ev.error.message : ev);
      }
    };
    device.addEventListener('uncapturederror', onUncapturedError);

    function resizeCanvas() {
      if (state.destroyed) return;
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || window.innerWidth));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      const pxW = Math.max(1, Math.round(cssW * dpr));
      const pxH = Math.max(1, Math.round(cssH * dpr));

      state.dpr = dpr;
      state.width = cssW;
      state.height = cssH;

      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
    }

    function renderFrame(now, forceSingle) {
      if (state.destroyed) return;
      if (canvas.width < 1 || canvas.height < 1) {
        resizeCanvas();
        if (canvas.width < 1 || canvas.height < 1) return;
      }

      const rawDt = now > state.lastNow ? (now - state.lastNow) * 0.001 : 0.0;
      if (now > state.lastNow) {
        state.lastNow = now;
      }
      const dt = clamp(rawDt, 0.0, 0.05);

      if (!reducedMotion) {
        state.elapsed += dt;
      }

      // Exponential smoothing for accent RGB, mouse parallax, and C2 attack-decay optical pulse
      const accentEase = reducedMotion ? 1.0 : 1.0 - Math.exp(-dt * 6.5);
      state.currentAccent[0] += (state.goalAccent[0] - state.currentAccent[0]) * accentEase;
      state.currentAccent[1] += (state.goalAccent[1] - state.currentAccent[1]) * accentEase;
      state.currentAccent[2] += (state.goalAccent[2] - state.currentAccent[2]) * accentEase;

      if (!state.pointerActive) {
        const t = state.elapsed;
        state.goalMouse[0] = reducedMotion ? 0.0 : Math.sin(t * 0.42) * 0.24;
        state.goalMouse[1] = reducedMotion ? 0.0 : Math.cos(t * 0.33) * 0.18;
      }
      const mouseEase = reducedMotion ? 1.0 : 1.0 - Math.exp(-dt * 8.0);
      state.mouse[0] += (state.goalMouse[0] - state.mouse[0]) * mouseEase;
      state.mouse[1] += (state.goalMouse[1] - state.mouse[1]) * mouseEase;

      if (!reducedMotion) {
        if (now - state.lastAutoPulse > 5600) {
          triggerPulseEnvelope(0.42);
        }
        if (dt > 0) {
          state.pulseDrive *= Math.exp(-dt * PULSE_DECAY_RATE);
          if (state.pulseDrive < 0.0005) state.pulseDrive = 0.0;
          const attackEase = 1.0 - Math.exp(-dt * PULSE_ATTACK_RATE);
          state.pulseStage1 += (state.pulseDrive - state.pulseStage1) * attackEase;
          state.pulse += (state.pulseStage1 - state.pulse) * attackEase;
          if (state.pulseDrive === 0.0 && state.pulseStage1 < 0.0005 && state.pulse < 0.0005) {
            state.pulseStage1 = 0.0;
            state.pulse = 0.0;
          }
        }
      } else if (forceSingle) {
        state.pulse = 0.35;
      }

      const aspect = canvas.width / Math.max(1, canvas.height);

      // Pack PureScript Params record using purwgsl-generated exact WGSL layout bridge
      stagingBytes.fill(0);
      try {
        activeLayoutMod.packParams(
          {
            time: state.elapsed,
            aspect,
            mouse: state.mouse,
            accent: state.currentAccent,
            pulse: state.pulse,
            targetIdx: state.targetIdx,
            mode: state.modeIdx,
          },
          stagingView,
          0
        );
      } catch (err) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[PureScriptHeroWgsl] packParams failed:', err);
        }
        return;
      }

      device.queue.writeBuffer(paramsBuffer, 0, stagingBytes);

      let textureView;
      try {
        textureView = context.getCurrentTexture().createView();
      } catch (_) {
        return;
      }

      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: textureView,
            clearValue: { r: 0.0314, g: 0.0431, b: 0.0784, a: 1.0 },
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      });
      pass.setPipeline(activePipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    }

    function scheduleTick() {
      if (state.destroyed || reducedMotion || !state.visible || state.tabHidden) {
        state.rafId = 0;
        return;
      }
      state.rafId = requestAnimationFrame(tick);
    }

    function tick(now) {
      state.rafId = 0;
      if (state.destroyed || reducedMotion || !state.visible || state.tabHidden) return;
      renderFrame(now, false);
      scheduleTick();
    }

    function resumeLoopIfActive() {
      if (state.destroyed) return;
      if (reducedMotion) {
        renderFrame(performance.now(), true);
        return;
      }
      if (state.visible && !state.tabHidden && state.rafId === 0) {
        const resumeNow = performance.now();
        state.lastNow = resumeNow;
        state.lastAutoPulse = resumeNow;
        scheduleTick();
      }
    }

    // Event bindings (cleaned up completely on destroy)
    const eventHost = canvas.parentElement || canvas;
    let resizeTimer = null;

    const onWindowResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeCanvas();
        if (reducedMotion || !state.rafId) {
          renderFrame(performance.now(), true);
        }
      }, 80);
    };

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2.0 - 1.0;
      const ny = 1.0 - ((e.clientY - rect.top) / rect.height) * 2.0;
      state.goalMouse[0] = clamp(nx, -1.0, 1.0);
      state.goalMouse[1] = clamp(ny, -1.0, 1.0);
      state.pointerActive = true;
    };

    const onPointerLeave = () => {
      state.pointerActive = false;
    };

    const onHostClick = (e) => {
      if (!state.onCrystalClick) return;
      if (e.target && e.target.closest && e.target.closest('a, button, input, select, textarea')) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      const isWide = rect.width / Math.max(1, rect.height) >= 1.1;
      const hitRegion = isWide
        ? u > 0.52 && v > 0.14 && v < 0.88
        : u > 0.18 && u < 0.82 && v > 0.08 && v < 0.56;
      if (hitRegion) {
        state.onCrystalClick();
      }
    };

    const onVisibilityChange = () => {
      state.tabHidden = document.hidden;
      if (!state.tabHidden) {
        resumeLoopIfActive();
      }
    };

    const onMotionChange = (ev) => {
      reducedMotion = Boolean(ev.matches);
      if (reducedMotion && state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = 0;
        renderFrame(performance.now(), true);
      } else {
        resumeLoopIfActive();
      }
    };

    window.addEventListener('resize', onWindowResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    eventHost.addEventListener('pointermove', onPointerMove, { passive: true });
    eventHost.addEventListener('pointerleave', onPointerLeave, { passive: true });
    eventHost.addEventListener('click', onHostClick);

    if (motionQuery) {
      if (typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', onMotionChange);
      } else if (typeof motionQuery.addListener === 'function') {
        motionQuery.addListener(onMotionChange);
      }
    }

    let intersectionObserver = null;
    if ('IntersectionObserver' in window) {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const isVisible = entries[0] ? entries[0].isIntersecting : true;
          state.visible = isVisible;
          if (isVisible) {
            resumeLoopIfActive();
          } else if (state.rafId) {
            cancelAnimationFrame(state.rafId);
            state.rafId = 0;
          }
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(canvas);
    }

    let resizeObserver = null;
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
        if (reducedMotion) {
          renderFrame(performance.now(), true);
        }
      });
      resizeObserver.observe(canvas);
    }

    // Initial sizing and first frame
    resizeCanvas();
    renderFrame(performance.now(), true);
    if (!reducedMotion) {
      scheduleTick();
    }

    const controller = {
      mode: 'webgpu',

      setTarget(id, hexColor, pulse) {
        if (state.destroyed) return;
        state.targetId = id || state.targetId;
        state.targetIdx = resolveTargetIndex(id, state.targetIdx);
        if (hexColor) {
          state.goalAccent = parseColorToVec3(hexColor, state.goalAccent);
        } else {
          const fallbackAccent = TARGET_SPECTRUM_ACCENTS[state.targetIdx];
          if (fallbackAccent) state.goalAccent = fallbackAccent.slice();
        }
        if (pulse !== false) {
          triggerPulseEnvelope(typeof pulse === 'number' ? pulse : 1.0);
        }
        if (reducedMotion) {
          state.currentAccent = state.goalAccent.slice();
          renderFrame(performance.now(), true);
        }
      },

      triggerPulse(intensity) {
        if (state.destroyed) return;
        triggerPulseEnvelope(typeof intensity === 'number' ? intensity : 1.0);
        if (reducedMotion) {
          renderFrame(performance.now(), true);
        }
      },

      async setShaderCode(wgsl, layoutJs) {
        if (state.destroyed) {
          return { ok: false, error: 'Hero WebGPU instance has been destroyed', errors: [] };
        }
        let nextLayoutMod;
        try {
          nextLayoutMod = await loadLayoutModule(layoutJs, activeLayoutMod);
        } catch (err) {
          return {
            ok: false,
            error: `Failed to load layout module: ${err && err.message ? err.message : err}`,
            errors: [],
          };
        }

        let nextBuilt;
        try {
          nextBuilt = await compileAndBuildPipeline(device, format, wgsl, nextLayoutMod);
        } catch (err) {
          return {
            ok: false,
            error: `Pipeline build failed: ${err && err.message ? err.message : err}`,
            errors: [],
          };
        }

        if (!nextBuilt.ok) {
          return {
            ok: false,
            error: nextBuilt.error,
            errors: nextBuilt.errors || [],
            warnings: nextBuilt.warnings || [],
          };
        }

        // Swap pipeline & uniform buffer cleanly only after full validation succeeds
        const oldBuffer = paramsBuffer;
        let nextBuffer = paramsBuffer;
        let nextBindGroup;

        if (nextBuilt.bufferSize !== activeBufferSize) {
          nextBuffer = device.createBuffer({
            label: 'PrismHero Params Uniform (Hot-Swap)',
            size: nextBuilt.bufferSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
          });
          stagingBytes = new Uint8Array(nextBuilt.bufferSize);
          stagingView = new DataView(stagingBytes.buffer);
          activeBufferSize = nextBuilt.bufferSize;
        }

        nextBindGroup = device.createBindGroup({
          layout: nextBuilt.pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: nextBuffer } }],
        });

        activePipeline = nextBuilt.pipeline;
        activeLayoutMod = nextLayoutMod;
        activeWgsl = wgsl;
        activeStride = nextBuilt.stride;
        paramsBuffer = nextBuffer;
        bindGroup = nextBindGroup;
        isCustomShader = true;

        if (oldBuffer !== nextBuffer) {
          try {
            oldBuffer.destroy();
          } catch (_) {}
        }

        triggerPulseEnvelope(0.85);
        if (reducedMotion || !state.rafId) {
          renderFrame(performance.now(), true);
        }

        return {
          ok: true,
          warnings: nextBuilt.warnings || [],
          paramsStride: activeStride,
          wgslLines: activeWgsl.split('\n').length,
        };
      },

      getSourceInfo() {
        return {
          mode: 'webgpu',
          wgslUrl: urls.wgslUrl,
          layoutUrl: urls.layoutUrl,
          sourceUrl: urls.sourceUrl,
          targetId: state.targetId,
          targetIndex: state.targetIdx,
          pulse: state.pulse,
          elapsed: state.elapsed,
          spectrumMode: SPECTRUM_MODES[state.modeIdx],
          spectrumModeIndex: state.modeIdx,
          spectrumModes: SPECTRUM_MODES.slice(),
          isCustomShader,
          wgslLines: activeWgsl ? activeWgsl.split('\n').length : 0,
          wgslBytes: activeWgsl ? activeWgsl.length : 0,
          paramsStride: activeStride,
          shader: activeLayoutMod && activeLayoutMod.SHADER ? activeLayoutMod.SHADER : null,
          layout: activeLayoutMod && activeLayoutMod.LAYOUT ? activeLayoutMod.LAYOUT : null,
          wgsl: activeWgsl,
        };
      },

      setMode(idx) {
        if (state.destroyed) return;
        state.modeIdx = resolveModeIndex(idx);
        triggerPulseEnvelope(0.75);
        if (reducedMotion) {
          renderFrame(performance.now(), true);
        }
      },

      destroy() {
        if (state.destroyed) return;
        state.destroyed = true;
        if (state.rafId) {
          cancelAnimationFrame(state.rafId);
          state.rafId = 0;
        }
        clearTimeout(resizeTimer);
        window.removeEventListener('resize', onWindowResize);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        eventHost.removeEventListener('pointermove', onPointerMove);
        eventHost.removeEventListener('pointerleave', onPointerLeave);
        eventHost.removeEventListener('click', onHostClick);
        device.removeEventListener('uncapturederror', onUncapturedError);

        if (motionQuery) {
          if (typeof motionQuery.removeEventListener === 'function') {
            motionQuery.removeEventListener('change', onMotionChange);
          } else if (typeof motionQuery.removeListener === 'function') {
            motionQuery.removeListener(onMotionChange);
          }
        }
        if (intersectionObserver) {
          intersectionObserver.disconnect();
          intersectionObserver = null;
        }
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        }
        try {
          paramsBuffer.destroy();
        } catch (_) {}
        try {
          context.unconfigure();
        } catch (_) {}
        try {
          device.destroy();
        } catch (_) {}
      },
    };

    return { ok: true, controller };
  }

  window.PureScriptHeroWgsl = {
    async init(canvas, options) {
      const opts = options || {};
      const urls = {
        wgslUrl: resolveAssetUrl(opts.wgslUrl || 'hero/prism.wgsl'),
        layoutUrl: resolveAssetUrl(opts.layoutUrl || 'hero/prism.layout.js'),
        sourceUrl: resolveAssetUrl(opts.sourceUrl || 'hero/PrismHero.purs'),
      };

      if (!canvas) {
        return createFallbackController(canvas, opts, urls, 'Missing canvas element');
      }

      try {
        const res = await initWebGpuHero(canvas, opts, urls);
        if (res && res.ok && res.controller) {
          return res.controller;
        }
        return createFallbackController(canvas, opts, urls, res && res.reason);
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        return createFallbackController(canvas, opts, urls, msg);
      }
    },
  };
})();
