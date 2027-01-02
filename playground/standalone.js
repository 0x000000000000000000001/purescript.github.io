/**
 * Standalone Playground Controller (/playground/)
 * Shares the exact same mu + PBO + 11-compiler Web Worker pipeline as the homepage,
 * adding target-aware header branding, links, and honest execution banner.
 */
(function () {
  'use strict';

  const BACKEND_INFO = {
    js: {
      compiler: 'purjs',
      subtitle: 'PureScript to ES2022+ JavaScript (live in browser)',
      repoUrl: 'https://github.com/0x000000000000000000001/purjs',
      repoLabel: 'purjs on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#javascript',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Runs the real <code>mu</code> frontend, <code>purescript-backend-optimizer</code>, and <strong>purjs</strong> locally in a Web Worker (zero servers), then executes the emitted ES2022+ bundle live in a sandboxed Worker. The native CLI binary is much faster.',
    },
    rust: {
      compiler: 'purust',
      subtitle: 'PureScript to zero-GC native Rust',
      repoUrl: 'https://github.com/0x000000000000000000001/purust',
      repoLabel: 'purust on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#rust',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic Rust with the real <strong>purust</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    go: {
      compiler: 'gopurs',
      subtitle: 'PureScript to native Go executables',
      repoUrl: 'https://github.com/0x000000000000000000001/gopurs',
      repoLabel: 'gopurs on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#go',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic Go with the real <strong>gopurs</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    java: {
      compiler: 'javapurs',
      subtitle: 'PureScript to typed Java 17/21+ and standalone JVM JARs',
      repoUrl: 'https://github.com/0x000000000000000000001/javapurs',
      repoLabel: 'javapurs on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#java',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic Java 17/21+ (sealed ADT interfaces, unboxed primitives, Virtual Threads, Maven/JVM FFI) with the real <strong>javapurs</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    dotnet: {
      compiler: 'sharpurs',
      subtitle: 'PureScript to typed C# on .NET (CoreCLR JIT & NativeAOT, C# & F# FFI)',
      repoUrl: 'https://github.com/0x000000000000000000001/sharpurs',
      repoLabel: 'sharpurs on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#fc',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic typed C# (supporting both C# <code>.cs</code> and F# <code>.fs</code> FFI, CoreCLR JIT, NativeAOT, and NuGet interop) with the real <strong>sharpurs</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    php: {
      compiler: 'phpurs',
      subtitle: 'PureScript to typed PHP 8.4+ modules',
      repoUrl: 'https://github.com/0x000000000000000000001/phpurs',
      repoLabel: 'phpurs on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#php',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic PHP 8 with the real <strong>phpurs</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    ruby: {
      compiler: 'puruby',
      subtitle: 'PureScript to YJIT-optimized Ruby 3.3+/4.x modules and bundles',
      repoUrl: 'https://github.com/0x000000000000000000001/puruby',
      repoLabel: 'puruby on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#ruby',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic YJIT-tuned Ruby 3.3+/4.x (zero-leak <code>.rb</code> FFI, cooperative Fibers/EventLoop for <code>Aff</code> &amp; HTTP, and RubyGems/Rails interop) with the real <strong>puruby</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    python: {
      compiler: 'pypurs',
      subtitle: 'PureScript to typed Python 3.12+ modules',
      repoUrl: 'https://github.com/0x000000000000000000001/pypurs',
      repoLabel: 'pypurs on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#python',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic Python 3.12+ with the real <strong>pypurs</strong> compiler (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). Native CLI builds are much faster; the output console below runs a semantic preview via <code>purjs</code>.',
    },
    wgsl: {
      compiler: 'purwgsl',
      subtitle: 'PureScript to WebGPU WGSL shaders (GPU & CPU parity)',
      repoUrl: 'https://github.com/0x000000000000000000001/purwgsl',
      repoLabel: 'purwgsl on GitHub',
      secondaryUrl: 'https://0x000000000000000000001.github.io/purwgsl/',
      secondaryLabel: '19 Live Demos',
      bannerHtml:
        'Compiles pure PureScript live to WebGPU <strong>WGSL</strong> + <code>.layout.js</code> in a local Web Worker and runs the shader directly on your GPU (or CPU JS parity fallback). Pick <strong>Live GPU Shader (purwgsl)</strong> for fragment execution, or browse the <a href="https://0x000000000000000000001.github.io/purwgsl/" target="_blank" rel="noopener">19-demo mosaic</a>.',
    },
    erlang: {
      compiler: 'purescript-backend-erl',
      subtitle: 'PureScript to Erlang / BEAM OTP modules',
      repoUrl: 'https://github.com/id3as/purescript-backend-erl',
      repoLabel: 'backend-erl on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#erlang',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic Erlang/BEAM modules with <strong>purescript-backend-erl</strong> (id3as, compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). The output console below runs a semantic preview via <code>purjs</code>.',
    },
    scheme: {
      compiler: 'purescm',
      subtitle: 'PureScript to Chez Scheme R6RS libraries',
      repoUrl: 'https://github.com/purescm/purescm',
      repoLabel: 'purescm on GitHub',
      secondaryUrl: 'https://github.com/0x000000000000000000001/polypurs#scheme',
      secondaryLabel: 'Benchmarks',
      bannerHtml:
        'Generates authentic Chez Scheme R6RS code with <strong>purescm</strong> (compiled to JS by <code>purjs</code>) locally in a Web Worker (zero servers). The output console below runs a semantic preview via <code>purjs</code>.',
    },
  };

  function updateChrome(targetId, syncUrl) {
    const pg = window.PureScriptPlayground;
    const meta = pg && pg.TARGETS_META && pg.TARGETS_META[targetId];
    const info = BACKEND_INFO[targetId] || BACKEND_INFO.js;
    if (!meta) return;

    document.documentElement.style.setProperty('--accent', meta.color);
    document.documentElement.style.setProperty('--accent-rgb', meta.rgb);
    document.title = `${info.compiler} Playground | PureScript to ${meta.name}`;

    const compilerEl = document.getElementById('pg-brand-compiler');
    const subEl = document.getElementById('pg-brand-sub');
    const ghLink = document.getElementById('pg-link-github');
    const secLink = document.getElementById('pg-link-secondary');
    const noticeEl = document.getElementById('pg-engine-notice');

    if (compilerEl) compilerEl.textContent = info.compiler;
    if (subEl) subEl.textContent = info.subtitle;
    if (ghLink) {
      ghLink.href = info.repoUrl;
      ghLink.textContent = info.repoLabel;
    }
    if (secLink) {
      secLink.href = info.secondaryUrl;
      secLink.textContent = info.secondaryLabel;
    }
    if (noticeEl) {
      noticeEl.innerHTML = info.bannerHtml;
    }

    if (syncUrl && window.history && typeof window.history.replaceState === 'function') {
      const qs = new URLSearchParams(window.location.search);
      qs.set('target', targetId);
      qs.delete('preset');
      const nextHash = /^#ps=/.test(window.location.hash || '') ? '' : (window.location.hash || '');
      const nextUrl = window.location.pathname + '?' + qs.toString() + nextHash;
      window.history.replaceState(null, '', nextUrl);
    }
  }

  function init() {
    const pg = window.PureScriptPlayground;
    if (!pg) return;

    const qs = new URLSearchParams(window.location.search);
    const initialTarget = (pg.normalizeTargetId && pg.normalizeTargetId(qs.get('target') || qs.get('backend') || '')) || 'js';
    let initialized = false;
    updateChrome(initialTarget, false);

    pg.init({
      basePath: '../',
      standalone: true,
      defaultPreset: 'fusion',
      defaultTarget: initialTarget,
      onTargetChange: (targetId, isManual) => {
        updateChrome(targetId, Boolean(isManual) && initialized);
      },
    });
    initialized = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
