/**
 * PureScript Homepage Interactions
 * - Synchronized top-to-bottom vertical rollers for ecosystems & target languages
 * - Live color synchronization with the faceted gemstone canvas
 * - Multi-target code preview tabs + clipboard copy buttons
 */
(function () {
  'use strict';

  const TARGETS = [
    {
      id: 'js',
      name: 'JavaScript',
      ecosystem: 'npm',
      color: '#f7df1e',
      gemColor: '#f5c542',
      rgb: '247, 223, 30',
      badge: 'Official · Production-ready',
      badgeKind: 'official',
      filename: 'Main.mjs',
      note: 'Readable ES modules with zero runtime overhead and effortless npm FFI.',
      code: `<span class="tk-c">// Generated readable ES module</span>
<span class="tk-k">import</span> * <span class="tk-k">as</span> <span class="tk-t">Console</span> <span class="tk-k">from</span> <span class="tk-s">"../Effect.Console/index.js"</span>;

<span class="tk-k">export const</span> <span class="tk-f">greet</span> = (user) =&gt;
  <span class="tk-s">"Hello, "</span> + user.name + <span class="tk-s">"!"</span>;

<span class="tk-k">export const</span> <span class="tk-f">main</span> =
  <span class="tk-t">Console</span>.log(<span class="tk-f">greet</span>({ name: <span class="tk-s">"PureScript"</span> }));`,
    },
    {
      id: 'go',
      name: 'Go',
      ecosystem: 'Go modules',
      color: '#29d3f2',
      gemColor: '#00c4e8',
      rgb: '41, 211, 242',
      badge: 'Community · Experimental',
      badgeKind: 'experimental',
      filename: 'main.go',
      note: 'Compile to fast native binaries with static types and Go ecosystem interop.',
      code: `<span class="tk-c">// Generated native Go package</span>
<span class="tk-k">package</span> main

<span class="tk-k">import</span> <span class="tk-s">"fmt"</span>

<span class="tk-k">func</span> <span class="tk-f">Greet</span>(user <span class="tk-k">struct</span>{ Name <span class="tk-t">string</span> }) <span class="tk-t">string</span> {
  <span class="tk-k">return</span> <span class="tk-s">"Hello, "</span> + user.Name + <span class="tk-s">"!"</span>
}

<span class="tk-k">func</span> <span class="tk-f">main</span>() {
  fmt.<span class="tk-f">Println</span>(<span class="tk-f">Greet</span>(<span class="tk-k">struct</span>{ Name <span class="tk-t">string</span> }{Name: <span class="tk-s">"PureScript"</span>}))
}`,
    },
    {
      id: 'erlang',
      name: 'Erlang',
      ecosystem: 'OTP',
      color: '#f44b74',
      gemColor: '#f03e6b',
      rgb: '244, 75, 116',
      badge: 'Community · Production-proven (purerl)',
      badgeKind: 'mature',
      filename: 'main@ps.erl',
      note: 'Run strongly-typed PureScript directly on the BEAM VM with full OTP supervision.',
      code: `<span class="tk-c">%% Generated BEAM module via purerl</span>
<span class="tk-k">-module</span>(main@ps).
<span class="tk-k">-export</span>([greet/1, main/0]).

<span class="tk-f">greet</span>(#{name := Name}) -&gt;
  &lt;&lt;<span class="tk-s">"Hello, "</span>/utf8, Name/binary, <span class="tk-s">"!"</span>/utf8&gt;&gt;.

<span class="tk-f">main</span>() -&gt;
  effect_console@ps:log(<span class="tk-f">greet</span>(#{name =&gt; &lt;&lt;<span class="tk-s">"PureScript"</span>/utf8&gt;&gt;})).`,
    },
    {
      id: 'rust',
      name: 'Rust',
      ecosystem: 'crates.io',
      color: '#ff7a3d',
      gemColor: '#ff6b2c',
      rgb: '255, 122, 61',
      badge: 'Community · Experimental',
      badgeKind: 'experimental',
      filename: 'main.rs',
      note: 'Compile pure functional modules to zero-cost native Rust binaries with Cargo interop.',
      code: `<span class="tk-c">// Generated native Rust module</span>
<span class="tk-k">struct</span> <span class="tk-t">User</span> { name: <span class="tk-t">String</span> }

<span class="tk-k">fn</span> <span class="tk-f">greet</span>(user: &amp;<span class="tk-t">User</span>) -&gt; <span class="tk-t">String</span> {
    format!(<span class="tk-s">"Hello, {}!"</span>, user.name)
}

<span class="tk-k">fn</span> <span class="tk-f">main</span>() {
    println!(<span class="tk-s">"{}"</span>, <span class="tk-f">greet</span>(&amp;<span class="tk-t">User</span> { name: <span class="tk-s">"PureScript"</span>.into() }));
}`,
    },
    {
      id: 'cpp',
      name: 'C++',
      ecosystem: 'C++ / STL',
      color: '#7daeff',
      gemColor: '#669df6',
      rgb: '125, 174, 255',
      badge: 'Community · Experimental (purescript-native)',
      badgeKind: 'experimental',
      filename: 'Main.cpp',
      note: 'Compile PureScript via CoreFn to native C++17 binaries with zero VM required.',
      code: `<span class="tk-c">// Generated native C++ via purescript-native</span>
<span class="tk-k">auto</span> <span class="tk-f">greet</span>(<span class="tk-k">const</span> <span class="tk-t">User</span>&amp; user) -&gt; <span class="tk-t">std::string</span> {
  <span class="tk-k">return</span> <span class="tk-s">"Hello, "</span> + user.name + <span class="tk-s">"!"</span>;
}

<span class="tk-k">auto</span> <span class="tk-f">main</span>() -&gt; <span class="tk-t">int</span> {
  <span class="tk-t">Effect::Console</span>::<span class="tk-f">log</span>(<span class="tk-f">greet</span>({ <span class="tk-s">"PureScript"</span> }))();
}`,
    },
    {
      id: 'python',
      name: 'Python',
      ecosystem: 'PyPI',
      color: '#4ea8ff',
      gemColor: '#3b9eff',
      rgb: '78, 168, 255',
      badge: 'Community · Experimental (purescript-python)',
      badgeKind: 'experimental',
      filename: 'main.py',
      note: 'Combine algebraic types with Python data science, scripting, and PyPI libraries.',
      code: `<span class="tk-c"># Generated Python module</span>
<span class="tk-k">def</span> <span class="tk-f">greet</span>(user):
    <span class="tk-k">return</span> <span class="tk-s">"Hello, "</span> + user[<span class="tk-s">"name"</span>] + <span class="tk-s">"!"</span>

<span class="tk-k">def</span> <span class="tk-f">main</span>():
    <span class="tk-f">print</span>(<span class="tk-f">greet</span>({<span class="tk-s">"name"</span>: <span class="tk-s">"PureScript"</span>}))`,
    },
    {
      id: 'lua',
      name: 'Lua',
      ecosystem: 'LuaRocks',
      color: '#9c8cff',
      gemColor: '#8878ff',
      rgb: '156, 140, 255',
      badge: 'Community · Experimental (purescript-lua)',
      badgeKind: 'experimental',
      filename: 'main.lua',
      note: 'Target embedded runtimes, games, Neovim plugins, and OpenResty with clean Lua.',
      code: `<span class="tk-c">-- Generated Lua module</span>
<span class="tk-k">local function</span> <span class="tk-f">greet</span>(user)
  <span class="tk-k">return</span> <span class="tk-s">"Hello, "</span> .. user.name .. <span class="tk-s">"!"</span>
<span class="tk-k">end</span>

<span class="tk-k">local function</span> <span class="tk-f">main</span>()
  <span class="tk-f">print</span>(<span class="tk-f">greet</span>({ name = <span class="tk-s">"PureScript"</span> }))
<span class="tk-k">end</span>`,
    },
  ];

  const CYCLE_MS = 2800;
  const STAGGER_MS = 130;

  let currentIdx = 0;
  let cycleTimer = null;
  let resumeTimer = null;
  let isHoverPaused = false;
  let gemWall = null;

  const ecoRoller = document.getElementById('ecosystem-roller');
  const langRoller = document.getElementById('language-roller');
  const heroPillsWrap = document.getElementById('hero-target-pills');
  const codeTabsWrap = document.getElementById('code-target-tabs');

  const codeFilenameEl = document.getElementById('target-filename');
  const codeBadgeEl = document.getElementById('target-badge');
  const codeOutputEl = document.getElementById('target-code-output');
  const codeNoteEl = document.getElementById('target-code-note');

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

    // Clear any stale states on other items
    items.forEach((el, i) => {
      if (i !== prevIdx && i !== nextIdx) {
        el.classList.remove('is-active', 'is-exiting', 'is-pre-enter');
      }
    });

    // Position next item above the slot without transition, then animate top -> bottom
    nextEl.classList.remove('is-active', 'is-exiting');
    nextEl.classList.add('is-pre-enter');
    // Force reflow so the browser registers the starting transform (-115%)
    void nextEl.offsetHeight;

    prevEl.classList.remove('is-active');
    prevEl.classList.add('is-exiting');

    nextEl.classList.remove('is-pre-enter');
    nextEl.classList.add('is-active');

    setTimeout(() => {
      prevEl.classList.remove('is-exiting');
    }, 620);
  }

  function buildTargetControls() {
    if (heroPillsWrap) {
      heroPillsWrap.innerHTML = '';
      TARGETS.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gem-pill' + (idx === 0 ? ' is-active' : '');
        btn.dataset.idx = String(idx);
        btn.style.setProperty('--pill-color', t.color);
        btn.style.setProperty('--pill-rgb', t.rgb);
        btn.innerHTML = `<span class="gem-dot" aria-hidden="true"></span><span>${t.name}</span>`;
        btn.addEventListener('click', () => selectTarget(idx, true));
        heroPillsWrap.appendChild(btn);
      });
    }

    if (codeTabsWrap) {
      codeTabsWrap.innerHTML = '';
      TARGETS.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.role = 'tab';
        btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
        btn.className = 'code-tab' + (idx === 0 ? ' is-active' : '');
        btn.dataset.idx = String(idx);
        btn.style.setProperty('--tab-color', t.color);
        btn.innerHTML = `<span class="gem-dot" aria-hidden="true"></span>${t.name}`;
        btn.addEventListener('click', () => selectTarget(idx, true));
        codeTabsWrap.appendChild(btn);
      });
    }
  }

  function updateCodeShowcase(target) {
    if (codeFilenameEl) codeFilenameEl.textContent = target.filename;
    if (codeBadgeEl) {
      codeBadgeEl.textContent = target.badge;
      codeBadgeEl.className = 'target-badge is-' + target.badgeKind;
    }
    if (codeOutputEl) {
      codeOutputEl.classList.add('is-swapping');
      setTimeout(() => {
        codeOutputEl.innerHTML = target.code;
        codeOutputEl.classList.remove('is-swapping');
      }, 110);
    }
    if (codeNoteEl) {
      codeNoteEl.textContent = target.note;
    }
  }

  function updateGlobalTheme(target) {
    document.documentElement.style.setProperty('--accent', target.color);
    document.documentElement.style.setProperty('--accent-rgb', target.rgb);
  }

  function updateButtons(idx) {
    document.querySelectorAll('.gem-pill').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.idx) === idx);
    });
    document.querySelectorAll('.code-tab').forEach((btn) => {
      const active = Number(btn.dataset.idx) === idx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  let ecoItems = [];
  let langItems = [];

  function selectTarget(nextIdx, isManual) {
    const prevIdx = currentIdx;
    const target = TARGETS[nextIdx];
    currentIdx = nextIdx;

    updateGlobalTheme(target);
    updateButtons(nextIdx);
    updateCodeShowcase(target);

    if (prevIdx !== nextIdx) {
      transitionRoller(ecoItems, prevIdx, nextIdx);
      setTimeout(() => {
        transitionRoller(langItems, prevIdx, nextIdx);
        if (gemWall) {
          gemWall.setTarget(target.id, target.gemColor, true);
        }
      }, STAGGER_MS);
    } else if (isManual && gemWall) {
      gemWall.triggerPulse(1.18);
    }

    if (isManual) {
      stopAutoCycle();
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        if (!isHoverPaused) startAutoCycle();
      }, 9000);
    }
  }

  function startAutoCycle() {
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    stopAutoCycle();
    cycleTimer = setInterval(() => {
      if (isHoverPaused || document.hidden) return;
      const next = (currentIdx + 1) % TARGETS.length;
      selectTarget(next, false);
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
        } catch (_) {
          // Fallback selection if clipboard API unavailable
        }
      });
    });
  }

  function init() {
    ecoItems = buildRollerItems(ecoRoller, 'ecosystem');
    langItems = buildRollerItems(langRoller, 'name');
    buildTargetControls();

    const initial = TARGETS[0];
    updateGlobalTheme(initial);
    if (codeOutputEl) codeOutputEl.innerHTML = initial.code;
    if (codeFilenameEl) codeFilenameEl.textContent = initial.filename;
    if (codeBadgeEl) {
      codeBadgeEl.textContent = initial.badge;
      codeBadgeEl.className = 'target-badge is-' + initial.badgeKind;
    }
    if (codeNoteEl) codeNoteEl.textContent = initial.note;

    const canvas = document.getElementById('gem-canvas');
    if (canvas && window.PureScriptGems) {
      gemWall = window.PureScriptGems.init(canvas, {
        accent: initial.gemColor,
        targetId: initial.id,
        onAlcoveClick: () => {
          const next = (currentIdx + 1) % TARGETS.length;
          selectTarget(next, true);
        },
      });
    }

    // Pause automatic rolling while hovering over manifesto or target chips
    const pauseZone = document.querySelector('.hero-copy');
    if (pauseZone) {
      pauseZone.addEventListener('pointerenter', () => {
        isHoverPaused = true;
      });
      pauseZone.addEventListener('pointerleave', () => {
        isHoverPaused = false;
      });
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
