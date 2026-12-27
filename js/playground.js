/**
 * PureScript Act II Live Multi-Backend In-Browser Playground
 * Zero backend servers: runs mu + purescript-backend-optimizer + 8 PureScript
 * compilers (all compiled by purjs) locally inside a Web Worker.
 */
(function () {
  'use strict';

  const TARGETS_META = {
    js: {
      id: 'js',
      name: 'JavaScript',
      compiler: 'purjs',
      badge: 'JS · ES2022+ (Live Exec)',
      badgeKind: 'official',
      color: '#f7df1e',
      rgb: '247, 223, 30',
      lang: 'js',
      note: 'Compiled in-browser by purjs (PureScript -> ES2022+ ESM) and executed live in a sandboxed Worker.',
    },
    rust: {
      id: 'rust',
      name: 'Rust',
      compiler: 'purust',
      badge: 'Native · Zero-GC Rust (purust)',
      badgeKind: 'active',
      color: '#ff7a3d',
      rgb: '255, 122, 61',
      lang: 'rust',
      note: 'Compiled in-browser by purust: monomorphized enums, borrowed references, and zero-GC native Rust (also powers Tauri 2 --lib crates).',
    },
    go: {
      id: 'go',
      name: 'Go',
      compiler: 'gopurs',
      badge: 'Native · Fast Builds Go (gopurs)',
      badgeKind: 'active',
      color: '#29d3f2',
      rgb: '41, 211, 242',
      lang: 'go',
      note: 'Compiled in-browser by gopurs: flat structs, StringBuilder lowering, and idiomatic Go packages.',
    },
    erlang: {
      id: 'erlang',
      name: 'Erlang',
      compiler: 'purescript-backend-erl',
      badge: 'Production BEAM/OTP (id3as)',
      badgeKind: 'mature',
      color: '#f44b74',
      rgb: '244, 75, 116',
      lang: 'erlang',
      note: 'Compiled in-browser by id3as purescript-backend-erl: native BEAM modules, map pattern matching, and binary strings.',
    },
    wgsl: {
      id: 'wgsl',
      name: 'WGSL',
      compiler: 'purwgsl',
      badge: 'WebGPU · Live GPU Shader (purwgsl)',
      badgeKind: 'active',
      color: '#38f8c4',
      rgb: '56, 248, 196',
      lang: 'wgsl',
      note: 'Compiled in-browser by purwgsl: pure PureScript records, ADTs, and monomorphized typeclasses lowered directly to WebGPU WGSL + .layout.js.',
    },
    python: {
      id: 'python',
      name: 'Python',
      compiler: 'pypurs',
      badge: 'Python 3.12+ · AI & ML (pypurs)',
      badgeKind: 'active',
      color: '#4ea8ff',
      rgb: '78, 168, 255',
      lang: 'python',
      note: 'Compiled in-browser by pypurs: clean Python 3.12+ modules ready for NumPy, PyTorch, Polars, and uv/venv ecosystems.',
    },
    php: {
      id: 'php',
      name: 'PHP',
      compiler: 'phpurs',
      badge: 'PHP 8+ · Web & Legacy (phpurs)',
      badgeKind: 'active',
      color: '#a78bfa',
      rgb: '167, 139, 250',
      lang: 'php',
      note: 'Compiled in-browser by phpurs: typed PHP 8 classes and functions for progressive migrations and Composer ecosystems.',
    },
    scheme: {
      id: 'scheme',
      name: 'Scheme',
      compiler: 'purescm',
      badge: 'Chez Scheme R6RS (purescm)',
      badgeKind: 'mature',
      color: '#34d399',
      rgb: '52, 211, 153',
      lang: 'scheme',
      note: 'Compiled in-browser by purescm: native R6RS Chez Scheme libraries with unboxed flonum arithmetic.',
    },
  };

  const PRESETS = [
    {
      id: 'adts',
      label: 'ADTs & Row Polymorphism',
      defaultTarget: 'js',
      desc: 'One PureScript module compiled live across JS, Rust, Go, Erlang, Python, PHP, Scheme, and WGSL.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)

data Shape
  = Circle Number
  | Rect Number Number

area :: Shape -> Number
area = case _ of
  Circle r -> 3.141592653589793 * r * r
  Rect w h -> w * h

-- Row-polymorphic: accepts any record containing a \`name\` field
greet :: forall r. { name :: String | r } -> String
greet user = "Hello, " <> user.name <> "!"

main :: Effect Unit
main = do
  let disk = Circle 3.0
  let panel = Rect 4.0 6.5
  log (greet { name: "PureScript Act II", role: "multi-target" })
  log ("Circle area = " <> show (area disk))
  log ("Rect area   = " <> show (area panel))
`,
    },
    {
      id: 'fusion',
      label: 'Typeclasses & Pipelines',
      defaultTarget: 'rust',
      desc: 'Monomorphized typeclasses, Maybe/Array transforms, and zero-allocation lowering via PBO.',
      code: `module Main where

import Prelude
import Data.Array as Array
import Data.Foldable (foldl)
import Data.Maybe (fromMaybe)
import Effect (Effect)
import Effect.Console (log)

class Metric a where
  score :: a -> Int

data Task
  = Quick Int
  | Milestone Int Int

instance Metric Task where
  score = case _ of
    Quick pts -> pts
    Milestone pts bonus -> pts * 2 + bonus

totalPriority :: Array Task -> Int
totalPriority tasks =
  foldl (+) 0 (Array.filter (_ > 10) (map score tasks))

bestScore :: Array Task -> Int
bestScore tasks =
  fromMaybe 0 (Array.head (Array.reverse (Array.sort (map score tasks))))

main :: Effect Unit
main = do
  let sprint = [ Quick 8, Quick 14, Milestone 9 5, Milestone 12 4 ]
  log ("Priority sum = " <> show (totalPriority sprint))
  log ("Peak score   = " <> show (bestScore sprint))
`,
    },
    {
      id: 'gpu',
      label: 'Live GPU Shader (purwgsl)',
      defaultTarget: 'wgsl',
      desc: 'Edit pure PureScript below: compiles live to WebGPU WGSL and runs side-by-side on GPU or CPU JS.',
      code: `module PrismLab where

import Prelude
import Purwgsl.Vec (Vec2(..), Vec3, Vec4, add3, clamp3, dot3, length2, mix3, scale3, vec2, vec3, vec4)
import Purwgsl.Math as Math

-- Sum ADT lowered to a bare u32 switch in WGSL
data Palette
  = Crystal
  | Ember
  | Plasma

type Params =
  { time :: Number
  , aspect :: Number
  , mouse :: Vec2
  , accent :: Vec3
  , pulse :: Number
  , targetIdx :: Number
  , palette :: Palette
  }

paletteColor :: Palette -> Number -> Vec3
paletteColor pal t = case pal of
  Crystal -> vec3 (0.35 + 0.55 * Math.sin t) (0.65 + 0.35 * Math.cos (t * 0.8)) (0.95)
  Ember   -> vec3 (0.98) (0.42 + 0.38 * Math.sin t) (0.18 + 0.25 * Math.cos t)
  Plasma  -> vec3 (0.25 + 0.65 * Math.cos t) (0.92) (0.78 + 0.22 * Math.sin (t * 1.4))

-- Pure PureScript fragment shader: runs identically on GPU (WGSL) and CPU (JS)!
shadePixel :: Params -> Vec2 -> Vec4
shadePixel p uv = case uv of
  Vec2 u v ->
    let
      x = (u - 0.5) * p.aspect * 2.0
      y = (0.5 - v) * 2.0
      r = length2 (vec2 x y)
      ang = Math.atan2 y x
      facets = Math.abs (Math.sin (ang * 6.0 + p.time * 0.7))
      ring = Math.exp (0.0 - Math.abs (r - (0.52 + 0.08 * Math.sin (p.time * 1.4 + ang * 3.0))) * 14.0)
      core = Math.exp (0.0 - r * r * 3.8)
      beam = Math.exp (0.0 - Math.abs (y - 0.16 * Math.sin (x * 4.5 - p.time * 2.1)) * 12.0) * Math.smoothstep 0.0 0.7 (x + 0.6)
      base = paletteColor p.palette (ang * 2.0 - p.time * 1.2 + r * 3.5)
      bg = vec3 0.031 0.043 0.078
      lit = add3 (scale3 (core * 0.7 + ring * 0.95 + facets * 0.18 * core) base) (scale3 (beam * 0.85) p.accent)
      col = clamp3 (add3 bg (mix3 lit base 0.25)) (vec3 0.0 0.0 0.0) (vec3 1.0 1.0 1.0)
      cx = dot3 col (vec3 1.0 0.0 0.0)
      cy = dot3 col (vec3 0.0 1.0 0.0)
      cz = dot3 col (vec3 0.0 0.0 1.0)
    in
      vec4 cx cy cz 1.0
`,
    },
    {
      id: 'tauri',
      label: 'Tauri 2 Desktop (Octopurs)',
      defaultTarget: 'rust',
      desc: 'One PureScript codebase split into @Browser (purjs) + embedded @Server Rust crate (purust --lib) with zero JSON/Serde glue.',
      code: `module MainDesktop where

import Prelude
import Data.Array as Array
import Data.Foldable (foldl)
import Effect (Effect)
import Effect.Console (log)
import Octo (Browser, On, Server, call, liftEffect, runMain)

type BoardPart = { label :: String, widthMm :: Int, heightMm :: Int }
type CutSummary = { parts :: Int, totalAreaCm2 :: Int, kerfAllowanceMm :: Int }

-- Pure domain logic: compiled into an in-process Rust crate via \`purust --lib\`
-- inside Tauri 2 (or directly to JS in the static Web build, same codebase!).
computeCutSummary :: Int -> Array BoardPart -> CutSummary
computeCutSummary bladeKerfMm parts =
  let
    areaMm2 = foldl (\\acc p -> acc + p.widthMm * p.heightMm) 0 parts
    n = Array.length parts
  in
    { parts: n
    , totalAreaCm2: areaMm2 / 100
    , kerfAllowanceMm: n * bladeKerfMm
    }

-- Typed multi-tier boundary: Octopurs synthesizes raw binary Octo.Wire IPC
-- plus compile-time OCTO_SCHEMA_HASH verification (zero manual Serde/JSON!).
solveInNativeRust :: Int -> Array BoardPart -> On Browser CutSummary
solveInNativeRust kerf parts =
  call @Server (pure (computeCutSummary kerf parts))

main :: Effect Unit
main = runMain @Browser do
  let cabinet =
        [ { label: "Side Left",  widthMm: 600, heightMm: 800 }
        , { label: "Side Right", widthMm: 600, heightMm: 800 }
        , { label: "Top Shelf",  widthMm: 564, heightMm: 580 }
        ]
  summary <- solveInNativeRust 3 cabinet
  liftEffect (log ("Tauri 2 Rust solver -> " <> show summary.parts <> " parts, " <> show summary.totalAreaCm2 <> " cm2"))
`,
    },
    {
      id: 'safety',
      label: 'Type Safety (Try Breaking It)',
      defaultTarget: 'erlang',
      desc: 'Real mu typechecker & exhaustivity checks in milliseconds. Uncomment a line below to see live errors.',
      code: `module Main where

import Prelude
import Effect (Effect)
import Effect.Console (log)

data OrderState
  = Draft
  | Paid Int
  | Shipped String

describeOrder :: OrderState -> String
describeOrder = case _ of
  Draft -> "Waiting for checkout"
  Paid cents -> "Paid (" <> show cents <> " cents)"
  Shipped tracking -> "In transit: " <> tracking
  -- Try deleting the \`Shipped\` branch above: mu catches PartialCase immediately!

-- Try uncommenting the line below to trigger a real TypesDoNotUnify error:
-- broken :: Int
-- broken = "not an integer"

main :: Effect Unit
main = do
  log (describeOrder Draft)
  log (describeOrder (Paid 4200))
  log (describeOrder (Shipped "PS-ACT-II"))
`,
    },
    {
      id: 'hero',
      label: 'Edit Hero Prism Live!',
      defaultTarget: 'wgsl',
      desc: 'Loads the actual hero/PrismHero.purs powering the top of this page. Edit it and click "Apply to Hero"!',
      fetchUrl: 'hero/PrismHero.purs',
      code: '-- Loading hero/PrismHero.purs...\n',
    },
  ];

  // Lightweight zero-dep syntax highlighter for clean dark theme readability
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightPureScript(code, diagByLine) {
    if (!code) return '\n';
    const tokenRe =
      /(--[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[A-Z][A-Za-z0-9_']*)|\b(module|where|import|as|hiding|data|type|newtype|class|instance|derive|forall|case|of|let|in|if|then|else|do|ado|foreign|infix|infixl|infixr)\b|\b([A-Z][A-Za-z0-9_']*)\b|\b(\d+(?:\.\d+)?)\b|(::|->|=>|<-|<>|\||\\)/g;
    const lines = code.split('\n');
    const out = new Array(lines.length);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let html = '';
      let lastIdx = 0;
      tokenRe.lastIndex = 0;
      let m;
      while ((m = tokenRe.exec(line)) !== null) {
        if (m.index > lastIdx) {
          html += escapeHtml(line.slice(lastIdx, m.index));
        }
        const tok = escapeHtml(m[0]);
        if (m[1]) html += '<span class="tk-c">' + tok + '</span>';
        else if (m[2]) html += '<span class="tk-s">' + tok + '</span>';
        else if (m[3]) html += '<span class="tk-a">' + tok + '</span>';
        else if (m[4]) html += '<span class="tk-k">' + tok + '</span>';
        else if (m[5]) html += '<span class="tk-t">' + tok + '</span>';
        else if (m[6]) html += '<span class="tk-n">' + tok + '</span>';
        else if (m[7]) html += '<span class="tk-o">' + tok + '</span>';
        else html += tok;
        lastIdx = tokenRe.lastIndex;
      }
      if (lastIdx < line.length) {
        html += escapeHtml(line.slice(lastIdx));
      }
      const sev = diagByLine && diagByLine.get(i + 1);
      out[i] = sev
        ? `<span class="pg-hl-line is-${sev}">${html || ' '}</span>`
        : html;
    }
    return out.join('\n') + '\n';
  }

  function highlightCode(code, lang) {
    if (!code) return '';
    const kwByLang = {
      js: /\b(import|export|from|const|let|var|function|return|if|else|for|while|switch|case|default|break|continue|new|typeof|instanceof|throw|try|catch|class|extends|true|false|null|undefined)\b/g,
      rust: /\b(pub|fn|let|mut|struct|enum|impl|trait|for|in|match|if|else|while|loop|return|use|mod|crate|type|where|const|static|ref|move|as|true|false|Self|self|unsafe)\b/g,
      go: /\b(package|import|func|type|struct|interface|var|const|if|else|for|range|switch|case|default|return|break|continue|go|defer|select|map|chan|true|false|nil)\b/g,
      erlang: /\b(case|of|end|fun|begin|when|if|receive|after|try|catch|true|false|andalso|orelse|not|div|rem|band|bor|bxor|bsl|bsr)\b/g,
      python: /\b(def|class|return|if|elif|else|for|in|while|import|from|as|lambda|try|except|raise|pass|break|continue|with|yield|None|True|False|and|or|not|is)\b/g,
      php: /\b(namespace|use|final|class|public|private|protected|function|return|if|else|elseif|for|foreach|while|switch|case|default|throw|new|const|match|fn|true|false|null|instanceof|static)\b/g,
      wgsl: /\b(struct|fn|var|let|const|if|else|for|while|loop|switch|case|default|return|break|continue|override|enable|true|false|uniform|storage|read_write|read|workgroup)\b/g,
      scheme: /\b(library|export|import|prefix|define|lambda|let|let\*|cond|if|else|begin|define-record-type|fields|immutable|set!)\b/g,
      purescript: /\b(module|where|import|as|data|type|newtype|class|instance|derive|forall|case|of|let|in|if|then|else|do|ado|foreign|infix|infixl|infixr)\b/g,
    };

    const commentRe =
      lang === 'python' ? /(#.*$)/gm
      : lang === 'erlang' ? /(%.*$)/gm
      : lang === 'scheme' ? /(;.*$)/gm
      : lang === 'purescript' ? /(--.*$)/gm
      : /(\/\/.*$)/gm;

    // Tokenize line by line to preserve comments & strings cleanly without nested spans
    const lines = code.split('\n');
    const kwRe = kwByLang[lang] || kwByLang.js;
    const out = new Array(lines.length);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Split single-line comments cleanly outside strings
      let commentStart = -1;
      let inStr = false;
      let strCh = '';
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        if (inStr) {
          if (ch === '\\') { j++; continue; }
          if (ch === strCh) inStr = false;
          continue;
        }
        if (ch === '"' || (ch === "'" && lang !== 'rust' && lang !== 'erlang' && lang !== 'purescript' && lang !== 'scheme')) {
          inStr = true;
          strCh = ch;
          continue;
        }
        if (
          (lang === 'python' && ch === '#') ||
          (lang === 'erlang' && ch === '%') ||
          (lang === 'scheme' && ch === ';') ||
          (lang === 'purescript' && ch === '-' && line[j + 1] === '-') ||
          (lang !== 'python' && lang !== 'erlang' && lang !== 'scheme' && lang !== 'purescript' && ch === '/' && line[j + 1] === '/')
        ) {
          commentStart = j;
          break;
        }
      }

      const codePart = commentStart >= 0 ? line.slice(0, commentStart) : line;
      const commentPart = commentStart >= 0 ? line.slice(commentStart) : '';

      // Protect string literals with placeholders
      const strings = [];
      let masked = codePart.replace(/"(?:\\.|[^"\\])*"/g, (m) => {
        const idx = strings.length;
        strings.push('<span class="tk-s">' + escapeHtml(m) + '</span>');
        return '\u0001S' + idx + '\u0002';
      });
      masked = escapeHtml(masked);
      if (lang === 'wgsl') {
        masked = masked.replace(/@[a-zA-Z_][a-zA-Z0-9_]*/g, '<span class="tk-a">$&</span>');
        masked = masked.replace(/\b(f32|i32|u32|bool|vec2|vec3|vec4|mat2x2|mat3x3|mat4x4|array)\b/g, '<span class="tk-t">$1</span>');
      } else if (lang === 'erlang') {
        masked = masked.replace(/^(-[a-z_]+)/, '<span class="tk-a">$1</span>');
      } else if (lang === 'rust') {
        masked = masked.replace(/(#!?\[[^\]]+\])/g, '<span class="tk-a">$1</span>');
        masked = masked.replace(/\b(f64|f32|i64|i32|u32|usize|bool|String|Vec|Option|Result|Rc)\b/g, '<span class="tk-t">$1</span>');
      } else if (lang === 'go') {
        masked = masked.replace(/\b(float64|float32|int64|int32|uint32|int|string|bool|byte|any)\b/g, '<span class="tk-t">$1</span>');
      }
      masked = masked.replace(kwRe, '<span class="tk-k">$1</span>');
      masked = masked.replace(/\u0001S(\d+)\u0002/g, (_, idx) => strings[Number(idx)]);

      out[i] = masked + (commentPart ? '<span class="tk-c">' + escapeHtml(commentPart) + '</span>' : '');
    }
    void commentRe;
    return out.join('\n');
  }

  // URL hash encoding/decoding (shareable snippets with zero database!)
  function toBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function encodeShareState(payload) {
    const raw = new TextEncoder().encode(JSON.stringify(payload));
    if (typeof CompressionStream !== 'undefined') {
      const cs = new CompressionStream('deflate-raw');
      const stream = new Blob([raw]).stream().pipeThrough(cs);
      const buf = new Uint8Array(await new Response(stream).arrayBuffer());
      return 'z:' + toBase64Url(buf);
    }
    return 'p:' + toBase64Url(raw);
  }

  async function decodeShareState(hashStr) {
    const m = /ps=([zp]:[A-Za-z0-9_-]+)/.exec(hashStr || '');
    if (!m) return null;
    const token = m[1];
    const kind = token[0];
    const bytes = fromBase64Url(token.slice(2));
    if (kind === 'z' && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([bytes]).stream().pipeThrough(ds);
      const text = await new Response(stream).text();
      return JSON.parse(text);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // Sandboxed JS execution in an ephemeral Blob Worker with 2.5s timeout
  function runJsBundleSandboxed(bundleCode) {
    return new Promise((resolve) => {
      const runnerCode = `
        const __logs = [];
        const __fmt = (v) => {
          if (typeof v === 'string') return v;
          try { return JSON.stringify(v); } catch (_) { return String(v); }
        };
        const __origLog = console.log;
        console.log = (...args) => { __logs.push({ level: 'log', text: args.map(__fmt).join(' ') }); };
        console.warn = (...args) => { __logs.push({ level: 'warn', text: args.map(__fmt).join(' ') }); };
        console.error = (...args) => { __logs.push({ level: 'error', text: args.map(__fmt).join(' ') }); };
        const __t0 = performance.now();
        try {
          const __fn = new Function(${JSON.stringify(bundleCode)});
          __fn();
          const __ms = Math.round((performance.now() - __t0) * 100) / 100;
          self.postMessage({ ok: true, logs: __logs, ms: __ms });
        } catch (err) {
          self.postMessage({ ok: false, logs: __logs, error: String(err && err.message ? err.message : err), ms: Math.round((performance.now() - __t0) * 100) / 100 });
        }
        console.log = __origLog;
      `;
      const blob = new Blob([runnerCode], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      const w = new Worker(url);
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        w.terminate();
        URL.revokeObjectURL(url);
        resolve({ ok: false, logs: [], error: 'Execution timed out after 2.5s', ms: 2500 });
      }, 2500);
      w.onmessage = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        w.terminate();
        URL.revokeObjectURL(url);
        resolve(ev.data);
      };
      w.onerror = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        w.terminate();
        URL.revokeObjectURL(url);
        resolve({ ok: false, logs: [], error: ev.message || 'Runtime error', ms: 0 });
      };
    });
  }

  // Mini WebGPU + CPU JS Parity Preview controller for WGSL fragment shaders
  class MiniShaderPreview {
    constructor(canvasGpu, canvasCpu, statsEl) {
      this.canvasGpu = canvasGpu;
      this.canvasCpu = canvasCpu;
      this.statsEl = statsEl;
      this.mode = 'gpu'; // 'gpu' | 'cpu'
      this.rafId = 0;
      this.startTime = performance.now();
      this.device = null;
      this.ctxGpu = null;
      this.format = null;
      this.pipeline = null;
      this.paramsBuffer = null;
      this.bindGroup = null;
      this.layoutMod = null;
      this.cpuShadeFn = null;
      this.mouse = [0, 0];
      this.accent = [0.22, 0.97, 0.77];
      this.active = false;
      this.gpuAvailable = Boolean(navigator.gpu);
      this.lastWgsl = '';
      this.lastLayoutJs = '';

      const onMove = (e) => {
        const rect = (this.mode === 'gpu' ? this.canvasGpu : this.canvasCpu).getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          this.mouse[0] = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          this.mouse[1] = 1 - ((e.clientY - rect.top) / rect.height) * 2;
        }
      };
      this.canvasGpu.addEventListener('pointermove', onMove, { passive: true });
      this.canvasCpu.addEventListener('pointermove', onMove, { passive: true });
    }

    setAccentRgb(rgbStr) {
      const parts = (rgbStr || '56, 248, 196').split(',').map((n) => Number(n.trim()) / 255);
      if (parts.length === 3 && parts.every(Number.isFinite)) this.accent = parts;
    }

    async ensureGpuDevice() {
      if (this.device) return true;
      if (!navigator.gpu) return false;
      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter) return false;
        this.device = await adapter.requestDevice();
        this.format = navigator.gpu.getPreferredCanvasFormat();
        this.ctxGpu = this.canvasGpu.getContext('webgpu');
        if (!this.ctxGpu) return false;
        this.ctxGpu.configure({ device: this.device, format: this.format, alphaMode: 'opaque' });
        return true;
      } catch (_) {
        return false;
      }
    }

    async mountWgsl(wgsl, layoutJs) {
      this.lastWgsl = wgsl;
      this.lastLayoutJs = layoutJs;
      const blobUrl = URL.createObjectURL(new Blob([layoutJs], { type: 'text/javascript' }));
      try {
        this.layoutMod = await import(/* @vite-ignore */ blobUrl);
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
      const shaderMeta = this.layoutMod.SHADER;
      if (!shaderMeta || shaderMeta.stage !== 'fragment') {
        this.stop();
        return { ok: false, reason: 'not-fragment' };
      }

      const hasGpu = await this.ensureGpuDevice();
      if (!hasGpu) {
        this.gpuAvailable = false;
        if (this.mode === 'gpu') this.mode = 'cpu';
        this.updateCanvasVisibility();
        return { ok: true, gpu: false };
      }

      const mod = this.device.createShaderModule({ code: wgsl });
      const info = await mod.getCompilationInfo();
      const errs = info.messages.filter((m) => m.type === 'error');
      if (errs.length > 0) {
        return { ok: false, reason: errs.map((e) => `Line ${e.lineNum}: ${e.message}`).join('\n') };
      }

      this.pipeline = await this.device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module: mod, entryPoint: shaderMeta.vertexEntryPoint || 'vs_main' },
        fragment: {
          module: mod,
          entryPoint: shaderMeta.fragmentEntryPoint || 'fs_main',
          targets: [{ format: this.format }],
        },
        primitive: { topology: 'triangle-list' },
      });

      const paramsName = shaderMeta.paramsStruct || 'Params';
      const layoutInfo = this.layoutMod.LAYOUT && this.layoutMod.LAYOUT[paramsName];
      const stride = layoutInfo ? Math.max(16, layoutInfo.stride) : 64;
      if (this.paramsBuffer) this.paramsBuffer.destroy();
      this.paramsBuffer = this.device.createBuffer({
        size: stride,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      this.paramsBytes = new Uint8Array(stride);
      this.paramsView = new DataView(this.paramsBytes.buffer);
      this.packFn = this.layoutMod['pack' + paramsName] || this.layoutMod.packParams;
      this.bindGroup = this.device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: this.paramsBuffer } }],
      });
      this.updateCanvasVisibility();
      this.start();
      return { ok: true, gpu: true };
    }

    mountCpuJs(runnableBundle, moduleName) {
      if (!runnableBundle || !moduleName) {
        this.cpuShadeFn = null;
        this.cpuModObj = null;
        return;
      }
      try {
        const modIdent = '$m$' + moduleName.replace(/\./g, '_$$');
        const factory = new Function(runnableBundle + `\nreturn typeof ${modIdent} !== 'undefined' ? ${modIdent} : null;`);
        const modObj = factory();
        this.cpuModObj = modObj;
        if (modObj && (typeof modObj.shadePixel$u === 'function' || typeof modObj.shadePixel === 'function')) {
          this.cpuShadeFn = modObj.shadePixel$u
            ? (p, u, v) => modObj.shadePixel$u(p, { _1: u, _2: v })
            : (p, u, v) => modObj.shadePixel(p)({ _1: u, _2: v });
        } else {
          this.cpuShadeFn = null;
        }
      } catch (_) {
        this.cpuShadeFn = null;
        this.cpuModObj = null;
      }
    }

    setMode(m) {
      this.mode = m === 'cpu' ? 'cpu' : (this.gpuAvailable ? 'gpu' : 'cpu');
      this.updateCanvasVisibility();
      if (this.active) this.start();
    }

    updateCanvasVisibility() {
      this.canvasGpu.style.display = this.mode === 'gpu' ? 'block' : 'none';
      this.canvasCpu.style.display = this.mode === 'cpu' ? 'block' : 'none';
    }

    buildParamsObj(t, aspect) {
      const m = this.cpuModObj || {};
      return {
        time: t,
        aspect,
        mouse: { _1: this.mouse[0], _2: this.mouse[1], x: this.mouse[0], y: this.mouse[1] },
        accent: { _1: this.accent[0], _2: this.accent[1], _3: this.accent[2], x: this.accent[0], y: this.accent[1], z: this.accent[2] },
        pulse: 0.25 + 0.15 * Math.sin(t * 2.0),
        targetIdx: 4.0,
        mode: m.ClassicPrism !== undefined ? m.ClassicPrism : 0,
        palette: m.Crystal !== undefined ? m.Crystal : 0,
      };
    }

    start() {
      this.active = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      let frameCount = 0;
      let accMs = 0;
      let lastReport = performance.now();

      const tick = (now) => {
        if (!this.active) return;
        const t = (now - this.startTime) * 0.001;
        const f0 = performance.now();

        if (this.mode === 'gpu' && this.device && this.pipeline && this.packFn) {
          const rect = this.canvasGpu.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = Math.max(160, Math.round((rect.width || 480) * dpr));
          const h = Math.max(100, Math.round((rect.height || 220) * dpr));
          if (this.canvasGpu.width !== w || this.canvasGpu.height !== h) {
            this.canvasGpu.width = w;
            this.canvasGpu.height = h;
          }
          const params = this.buildParamsObj(t, w / h);
          // For purwgsl packParams, enum fields accept numeric 0 or tagged obj
          params.mode = 0;
          params.palette = 0;
          this.packFn(params, this.paramsView, 0);
          this.device.queue.writeBuffer(this.paramsBuffer, 0, this.paramsBytes);
          const enc = this.device.createCommandEncoder();
          const pass = enc.beginRenderPass({
            colorAttachments: [{
              view: this.ctxGpu.getCurrentTexture().createView(),
              loadOp: 'clear',
              clearValue: { r: 0.031, g: 0.043, b: 0.078, a: 1 },
              storeOp: 'store',
            }],
          });
          pass.setPipeline(this.pipeline);
          pass.setBindGroup(0, this.bindGroup);
          pass.draw(3);
          pass.end();
          this.device.queue.submit([enc.finish()]);
        } else if (this.mode === 'cpu' && this.cpuShadeFn) {
          const w = 160;
          const h = 88;
          if (this.canvasCpu.width !== w || this.canvasCpu.height !== h) {
            this.canvasCpu.width = w;
            this.canvasCpu.height = h;
          }
          const ctx2d = this.canvasCpu.getContext('2d');
          const img = ctx2d.createImageData(w, h);
          const data = img.data;
          const params = this.buildParamsObj(t, w / h);
          for (let py = 0; py < h; py++) {
            const v = (py + 0.5) / h;
            for (let px = 0; px < w; px++) {
              const u = (px + 0.5) / w;
              const col = this.cpuShadeFn(params, u, v);
              const off = (py * w + px) * 4;
              data[off] = Math.max(0, Math.min(255, Math.round((col._1 || 0) * 255)));
              data[off + 1] = Math.max(0, Math.min(255, Math.round((col._2 || 0) * 255)));
              data[off + 2] = Math.max(0, Math.min(255, Math.round((col._3 || 0) * 255)));
              data[off + 3] = 255;
            }
          }
          ctx2d.putImageData(img, 0, 0);
        }

        if (this.mode === 'cpu' && !this.cpuShadeFn) {
          if (this.statsEl) this.statsEl.textContent = 'Compiling CPU JS parity (purjs)...';
          this.rafId = requestAnimationFrame(tick);
          return;
        }
        accMs += performance.now() - f0;
        frameCount++;
        if (now - lastReport > 350 && this.statsEl) {
          const avg = (accMs / Math.max(1, frameCount)).toFixed(2);
          const label = this.mode === 'gpu'
            ? `WebGPU WGSL · ${this.canvasGpu.width}x${this.canvasGpu.height} · ${avg} ms/frame`
            : `CPU JS (purjs) · 160x88 parity · ${avg} ms/frame`;
          this.statsEl.textContent = label;
          frameCount = 0;
          accMs = 0;
          lastReport = now;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }
  }

  class PlaygroundController {
    constructor(opts) {
      this.onTargetChange = (opts && opts.onTargetChange) || null;
      this.onApplyHeroShader = (opts && opts.onApplyHeroShader) || null;

      this.worker = null;
      this.reqSeq = 0;
      this.debounceTimer = null;
      this.activeTarget = 'js';
      this.compareTarget = 'rust';
      this.viewMode = 'single'; // 'single' | 'compare' | 'matrix'
      this.activePreset = 'adts';
      this.lastOutputs = {};
      this.lastModuleName = 'Main';
      this.hasBooted = false;
      this.hasAutofocused = false;
      this.diagByLine = new Map();
      this.heroSourceCache = null;

      this.els = {
        root: document.getElementById('playground-app'),
        editorWindow: document.querySelector('.pg-editor-window'),
        editor: document.getElementById('pg-editor'),
        highlightPre: document.getElementById('pg-highlight'),
        highlightCode: document.getElementById('pg-highlight-code'),
        gutter: document.getElementById('pg-gutter'),
        loader: document.getElementById('pg-loader'),
        loaderText: document.getElementById('pg-loader-text'),
        presets: document.getElementById('pg-presets'),
        presetDesc: document.getElementById('pg-preset-desc'),
        tabs: document.getElementById('code-target-tabs'),
        viewBtns: document.querySelectorAll('[data-pg-view]'),
        compareSelect: document.getElementById('pg-compare-select'),
        statusDot: document.getElementById('pg-status-dot'),
        statusText: document.getElementById('pg-status-text'),
        timingBadge: document.getElementById('pg-timing-badge'),
        typesBar: document.getElementById('pg-types-bar'),
        diagBox: document.getElementById('pg-diagnostics'),
        outputsWrap: document.getElementById('pg-outputs'),
        shareBtn: document.getElementById('pg-share-btn'),
        runJsBtn: document.getElementById('pg-run-js-btn'),
        jsRunnerWrap: document.getElementById('pg-js-runner'),
        jsConsole: document.getElementById('pg-js-console'),
        jsRunTime: document.getElementById('pg-js-runtime'),
        gpuPreviewWrap: document.getElementById('pg-gpu-preview'),
        gpuCanvas: document.getElementById('pg-gpu-canvas'),
        cpuCanvas: document.getElementById('pg-cpu-canvas'),
        gpuStats: document.getElementById('pg-gpu-stats'),
        gpuModeBtns: document.querySelectorAll('[data-gpu-mode]'),
        applyHeroBtn: document.getElementById('pg-apply-hero-btn'),
      };

      if (!this.els.root || !this.els.editor) return;

      this.shaderPreview = new MiniShaderPreview(
        this.els.gpuCanvas,
        this.els.cpuCanvas,
        this.els.gpuStats
      );

      this.bindEvents();
      this.renderPresets();
      this.renderTargetTabs();
      this.initFromHashOrDefault();
      this.observeForLazyBoot();
    }

    ensureWorker() {
      if (this.worker) return this.worker;
      this.worker = new Worker(new URL('js/playground-worker.js', document.baseURI), { type: 'module' });
      this.worker.addEventListener('message', (ev) => this.handleWorkerMessage(ev.data));
      this.worker.addEventListener('error', (ev) => {
        this.setStatus('error', 'Compiler worker error: ' + (ev.message || 'unknown'));
      });
      return this.worker;
    }

    observeForLazyBoot() {
      if (typeof IntersectionObserver === 'undefined') {
        this.bootAndCompile();
        return;
      }
      if (!this.hasBooted) {
        const bootIo = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              bootIo.disconnect();
              this.bootAndCompile();
            }
          },
          { rootMargin: '320px 0px' }
        );
        bootIo.observe(this.els.root);
      }

      // Smart one-time autofocus when user scrolls squarely into the Playground (desktop only)
      const focusIo = new IntersectionObserver(
        (entries) => {
          if (this.hasAutofocused) {
            focusIo.disconnect();
            return;
          }
          const hit = entries.find((e) => e.isIntersecting && e.intersectionRatio >= 0.35);
          if (hit) {
            focusIo.disconnect();
            this.focusEditor(false);
          }
        },
        { threshold: [0.35, 0.5] }
      );
      focusIo.observe(this.els.root);
    }

    focusEditor(force) {
      if (!this.els.editor) return;
      if (!force && (this.hasAutofocused || window.innerWidth < 760)) return;
      const active = document.activeElement;
      if (!force && active && active !== document.body && active !== document.documentElement) return;
      this.hasAutofocused = true;
      try {
        this.els.editor.focus({ preventScroll: true });
        // Place caret on an inviting editable line (e.g. inside greet or line 1)
        const val = this.els.editor.value;
        const idx = val.indexOf('"PureScript Act II"');
        if (idx >= 0) {
          this.els.editor.setSelectionRange(idx + 1, idx + 18);
        }
      } catch (_) {}
      if (this.els.editorWindow) {
        this.els.editorWindow.classList.remove('is-focus-pulse');
        void this.els.editorWindow.offsetWidth;
        this.els.editorWindow.classList.add('is-focus-pulse');
      }
    }

    setLoading(isLoading, label) {
      if (this.els.loader) {
        this.els.loader.hidden = !isLoading;
      }
      if (label && this.els.loaderText) {
        this.els.loaderText.textContent = label;
      }
      if (this.els.outputsWrap) {
        this.els.outputsWrap.classList.toggle('is-compiling', Boolean(isLoading));
      }
    }

    updateHighlight() {
      if (!this.els.highlightCode) return;
      this.els.highlightCode.innerHTML = highlightPureScript(this.els.editor.value, this.diagByLine);
      this.syncEditorScroll();
    }

    syncEditorScroll() {
      if (this.els.gutter) this.els.gutter.scrollTop = this.els.editor.scrollTop;
      if (this.els.highlightPre) {
        this.els.highlightPre.scrollTop = this.els.editor.scrollTop;
        this.els.highlightPre.scrollLeft = this.els.editor.scrollLeft;
      }
    }

    bootAndCompile() {
      if (this.hasBooted) return;
      this.hasBooted = true;
      this.ensureWorker();
      this.compileNow();
    }

    async initFromHashOrDefault() {
      try {
        const shared = await decodeShareState(window.location.hash);
        if (shared && typeof shared.code === 'string') {
          this.activePreset = '';
          this.els.editor.value = shared.code;
          if (shared.target && TARGETS_META[shared.target]) this.activeTarget = shared.target;
          if (shared.compare && TARGETS_META[shared.compare]) this.compareTarget = shared.compare;
          if (shared.view === 'single' || shared.view === 'compare' || shared.view === 'matrix') {
            this.viewMode = shared.view;
          }
          this.syncControls();
          this.updateGutter();
          this.updateHighlight();
          this.bootAndCompile();
          return;
        }
      } catch (_) {
        // Ignore malformed share hash
      }
      this.loadPreset('adts', false);
    }

    bindEvents() {
      this.els.editor.addEventListener('input', () => {
        this.diagByLine.clear();
        this.updateGutter();
        this.updateHighlight();
        this.setLoading(true, 'Recompiling on edit...');
        this.scheduleCompile(340);
      });

      this.els.editor.addEventListener('scroll', () => {
        this.syncEditorScroll();
      });

      this.els.editor.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const el = this.els.editor;
          const start = el.selectionStart;
          const end = el.selectionEnd;
          el.value = el.value.slice(0, start) + '  ' + el.value.slice(end);
          el.selectionStart = el.selectionEnd = start + 2;
          this.updateGutter();
          this.updateHighlight();
          this.setLoading(true, 'Recompiling on edit...');
          this.scheduleCompile(340);
        }
      });

      this.els.viewBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.viewMode = btn.dataset.pgView;
          this.syncControls();
          this.bootAndCompile();
          this.compileNow();
        });
      });

      if (this.els.compareSelect) {
        this.els.compareSelect.addEventListener('change', () => {
          this.compareTarget = this.els.compareSelect.value;
          this.compileNow();
        });
      }

      if (this.els.shareBtn) {
        this.els.shareBtn.addEventListener('click', async () => {
          try {
            const encoded = await encodeShareState({
              code: this.els.editor.value,
              target: this.activeTarget,
              compare: this.compareTarget,
              view: this.viewMode,
            });
            const url = window.location.origin + window.location.pathname + '#playground&ps=' + encoded;
            window.history.replaceState(null, '', '#playground&ps=' + encoded);
            await navigator.clipboard.writeText(url);
            const orig = this.els.shareBtn.textContent;
            this.els.shareBtn.textContent = 'Link Copied!';
            this.els.shareBtn.classList.add('is-copied');
            setTimeout(() => {
              this.els.shareBtn.textContent = orig;
              this.els.shareBtn.classList.remove('is-copied');
            }, 1800);
          } catch (_) {
            // Fallback silently
          }
        });
      }

      if (this.els.runJsBtn) {
        this.els.runJsBtn.addEventListener('click', () => {
          const jsOut = this.lastOutputs.js;
          if (jsOut && jsOut.ok && jsOut.runnableBundle) {
            this.executeJsBundle(jsOut.runnableBundle);
          } else {
            this.activeTarget = 'js';
            this.syncControls();
            this.compileNow();
          }
        });
      }

      this.els.gpuModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.gpuMode;
          this.els.gpuModeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
          this.shaderPreview.setMode(mode);
          if (mode === 'cpu') {
            const jsOut = this.lastOutputs.js;
            if (jsOut && jsOut.ok && jsOut.runnableBundle && jsOut.moduleName === this.lastModuleName) {
              this.shaderPreview.mountCpuJs(jsOut.runnableBundle, this.lastModuleName);
            } else {
              this.shaderPreview.cpuShadeFn = null;
              this.compileNow(['wgsl', 'js']);
            }
          }
        });
      });

      if (this.els.applyHeroBtn) {
        this.els.applyHeroBtn.addEventListener('click', async () => {
          const wgslOut = this.lastOutputs.wgsl;
          if (!wgslOut || !wgslOut.ok || !this.onApplyHeroShader) return;
          const res = await this.onApplyHeroShader(wgslOut.code, wgslOut.runnableBundle);
          const orig = this.els.applyHeroBtn.textContent;
          if (res && res.ok) {
            this.els.applyHeroBtn.textContent = 'Applied to Hero!';
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            this.els.applyHeroBtn.textContent = 'Needs Params + shadePixel';
          }
          setTimeout(() => {
            this.els.applyHeroBtn.textContent = orig;
          }, 2200);
        });
      }
    }

    renderPresets() {
      if (!this.els.presets) return;
      this.els.presets.innerHTML = '';
      PRESETS.forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pg-preset-btn' + (p.id === this.activePreset ? ' is-active' : '');
        btn.dataset.preset = p.id;
        btn.textContent = p.label;
        btn.addEventListener('click', () => this.loadPreset(p.id, true));
        this.els.presets.appendChild(btn);
      });
    }

    renderTargetTabs() {
      if (!this.els.tabs) return;
      this.els.tabs.innerHTML = '';
      Object.values(TARGETS_META).forEach((t) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.role = 'tab';
        btn.dataset.target = t.id;
        btn.className = 'code-tab' + (t.id === this.activeTarget ? ' is-active' : '');
        btn.style.setProperty('--tab-color', t.color);
        btn.innerHTML = `<span class="gem-dot" aria-hidden="true"></span><span>${t.name}</span><span class="tab-compiler">${t.compiler === 'purescript-backend-erl' ? 'backend-erl' : t.compiler}</span>`;
        btn.addEventListener('click', () => {
          this.setTarget(t.id, true);
        });
        this.els.tabs.appendChild(btn);
      });
    }

    async loadPreset(presetId, triggerCompile) {
      const preset = PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      this.activePreset = preset.id;
      if (this.els.presetDesc) this.els.presetDesc.textContent = preset.desc;

      if (preset.fetchUrl) {
        if (!this.heroSourceCache) {
          this.setStatus('loading', 'Fetching hero/PrismHero.purs...');
          try {
            const r = await fetch(preset.fetchUrl);
            this.heroSourceCache = await r.text();
          } catch (e) {
            this.heroSourceCache = '-- Failed to load ' + preset.fetchUrl + ': ' + e.message;
          }
        }
        this.els.editor.value = this.heroSourceCache;
      } else {
        this.els.editor.value = preset.code;
      }

      if (preset.defaultTarget && this.viewMode === 'single') {
        this.activeTarget = preset.defaultTarget;
        if (this.onTargetChange) this.onTargetChange(this.activeTarget, false);
      }

      this.diagByLine.clear();
      this.syncControls();
      this.updateGutter();
      this.updateHighlight();
      if (triggerCompile) {
        this.bootAndCompile();
        this.compileNow();
      }
    }

    setTarget(targetId, notifyParent) {
      if (!TARGETS_META[targetId]) return;
      this.activeTarget = targetId;
      if (this.compareTarget === targetId) {
        this.compareTarget = targetId === 'rust' ? 'erlang' : 'rust';
      }
      this.syncControls();
      if (notifyParent && this.onTargetChange) {
        this.onTargetChange(targetId, true);
      }
      if (this.hasBooted) {
        this.compileNow();
      }
    }

    syncControls() {
      document.querySelectorAll('.pg-preset-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.preset === this.activePreset);
      });
      document.querySelectorAll('#code-target-tabs .code-tab').forEach((b) => {
        const active = b.dataset.target === this.activeTarget;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      this.els.viewBtns.forEach((b) => {
        b.classList.toggle('is-active', b.dataset.pgView === this.viewMode);
      });
      if (this.els.compareSelect) {
        this.els.compareSelect.value = this.compareTarget;
        this.els.compareSelect.style.display = this.viewMode === 'compare' ? 'inline-flex' : 'none';
      }
      this.els.root.dataset.view = this.viewMode;
    }

    updateGutter() {
      if (!this.els.gutter) return;
      const lines = this.els.editor.value.split('\n').length;
      let html = '';
      for (let i = 1; i <= lines; i++) html += i + '\n';
      this.els.gutter.textContent = html;
    }

    setStatus(kind, text) {
      if (this.els.statusDot) this.els.statusDot.dataset.state = kind;
      if (this.els.statusText) this.els.statusText.textContent = text;
    }

    getRequestedTargets() {
      if (this.viewMode === 'matrix') return ['js', 'rust', 'go', 'erlang'];
      if (this.viewMode === 'compare') {
        return this.activeTarget === this.compareTarget
          ? [this.activeTarget]
          : [this.activeTarget, this.compareTarget];
      }
      // In WGSL single mode, also compile JS when CPU parity mode is active or shader preset loaded
      if (this.activeTarget === 'wgsl' && this.shaderPreview.mode === 'cpu') {
        return ['wgsl', 'js'];
      }
      return [this.activeTarget];
    }

    scheduleCompile(delayMs) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => {
        this.bootAndCompile();
        this.compileNow();
      }, delayMs);
    }

    compileNow(explicitTargets) {
      const worker = this.ensureWorker();
      const targets = explicitTargets || this.getRequestedTargets();
      const reqId = ++this.reqSeq;
      const msg = 'Compiling in browser (' + targets.join(', ') + ')...';
      this.setStatus('loading', msg);
      this.setLoading(true, msg);
      worker.postMessage({
        type: 'compile',
        reqId,
        source: this.els.editor.value,
        targets,
      });
    }

    async handleWorkerMessage(msg) {
      if (!msg) return;
      if (msg.type === 'status') {
        this.setStatus('loading', msg.message);
        this.setLoading(true, msg.message);
        return;
      }
      if (msg.type !== 'result') return;
      if (msg.reqId !== this.reqSeq) return; // Ignore stale responses

      this.setLoading(false);
      this.renderDiagnostics(msg.diagnostics || []);
      this.renderTypes(msg.types || []);

      if (!msg.ok) {
        this.setStatus('error', `Type/parse error (${msg.muMs} ms in mu · 0 server calls)`);
        if (this.els.timingBadge) {
          this.els.timingBadge.textContent = `mu ${msg.muMs} ms · local Web Worker`;
        }
        return;
      }

      this.lastModuleName = msg.moduleName || 'Main';
      Object.entries(msg.outputs || {}).forEach(([k, v]) => {
        this.lastOutputs[k] = Object.assign({ moduleName: this.lastModuleName }, v);
      });

      const shownTargets = this.viewMode === 'matrix'
        ? ['js', 'rust', 'go', 'erlang']
        : this.viewMode === 'compare'
          ? (this.activeTarget === this.compareTarget ? [this.activeTarget] : [this.activeTarget, this.compareTarget])
          : [this.activeTarget];

      this.renderOutputPanels(shownTargets, msg.outputs || {});

      const primaryOut = (msg.outputs && msg.outputs[shownTargets[0]]) || {};
      const muTxt = msg.muCached ? 'mu cached (0 ms)' : `mu ${msg.muMs} ms`;
      const beTxt = primaryOut.ms != null ? `${TARGETS_META[shownTargets[0]].compiler} ${primaryOut.ms} ms` : '';
      if (this.els.timingBadge) {
        this.els.timingBadge.textContent = `${muTxt} · ${beTxt} · 0 server calls`;
      }
      this.setStatus(
        primaryOut.ok ? 'ok' : 'error',
        primaryOut.ok
          ? `Compiled ${msg.moduleName} locally (${msg.moduleCount} stdlib modules loaded)`
          : `${TARGETS_META[shownTargets[0]].compiler}: ${primaryOut.error || 'compile error'}`
      );

      // Live JS execution when JS tab is visible in single mode
      const showJsRunner = this.viewMode === 'single' && this.activeTarget === 'js' && primaryOut.ok && primaryOut.runnableBundle;
      if (this.els.jsRunnerWrap) {
        this.els.jsRunnerWrap.hidden = !showJsRunner;
      }
      if (showJsRunner) {
        this.executeJsBundle(primaryOut.runnableBundle);
      }

      // Live WebGPU / CPU JS Shader Preview when WGSL output is a fragment shader
      const wgslOut = msg.outputs && msg.outputs.wgsl;
      const isLiveFragment =
        this.viewMode === 'single' &&
        this.activeTarget === 'wgsl' &&
        wgslOut &&
        wgslOut.ok &&
        wgslOut.code.includes('@fragment') &&
        wgslOut.runnableBundle;

      if (this.els.gpuPreviewWrap) {
        this.els.gpuPreviewWrap.hidden = !isLiveFragment;
      }
      if (isLiveFragment) {
        const jsOut = (msg.outputs && msg.outputs.js) || (this.lastOutputs.js && this.lastOutputs.js.moduleName === this.lastModuleName ? this.lastOutputs.js : null);
        if (jsOut && jsOut.ok && jsOut.runnableBundle) {
          this.shaderPreview.mountCpuJs(jsOut.runnableBundle, this.lastModuleName);
        } else {
          this.shaderPreview.cpuShadeFn = null;
        }
        this.shaderPreview.setAccentRgb(TARGETS_META.wgsl.rgb);
        const mountRes = await this.shaderPreview.mountWgsl(wgslOut.code, wgslOut.runnableBundle);
        if (this.els.applyHeroBtn) {
          this.els.applyHeroBtn.hidden = !Boolean(this.onApplyHeroShader);
        }
        if (mountRes && !mountRes.ok && mountRes.reason && mountRes.reason !== 'not-fragment') {
          this.setStatus('error', 'WebGPU shader error: ' + mountRes.reason);
        }
      } else {
        this.shaderPreview.stop();
      }
    }

    async executeJsBundle(bundleCode) {
      if (!this.els.jsConsole) return;
      this.els.jsConsole.innerHTML = '<span class="pg-console-muted">Running in sandboxed Worker...</span>';
      const res = await runJsBundleSandboxed(bundleCode);
      if (this.els.jsRunTime) {
        this.els.jsRunTime.textContent = `${res.ms} ms`;
      }
      if (!res.ok) {
        this.els.jsConsole.innerHTML =
          (res.logs || []).map((l) => `<div class="pg-log-line">${escapeHtml(l.text)}</div>`).join('') +
          `<div class="pg-log-err">${escapeHtml(res.error || 'Runtime error')}</div>`;
        return;
      }
      if (!res.logs || res.logs.length === 0) {
        this.els.jsConsole.innerHTML = '<span class="pg-console-muted">(Executed cleanly, no console output)</span>';
        return;
      }
      this.els.jsConsole.innerHTML = res.logs
        .map((l) => `<div class="pg-log-line is-${l.level}"><span class="pg-log-arrow">&rsaquo;</span> ${escapeHtml(l.text)}</div>`)
        .join('');
    }

    renderDiagnostics(diags) {
      this.diagByLine.clear();
      if (Array.isArray(diags)) {
        diags.forEach((d) => {
          if (d.line) {
            const prev = this.diagByLine.get(d.line);
            if (prev !== 'error') this.diagByLine.set(d.line, d.severity || 'error');
          }
        });
      }
      this.updateHighlight();
      if (!this.els.diagBox) return;
      if (!diags || diags.length === 0) {
        this.els.diagBox.hidden = true;
        this.els.diagBox.innerHTML = '';
        return;
      }
      this.els.diagBox.hidden = false;
      this.els.diagBox.innerHTML = diags
        .map((d) => {
          const loc = d.line ? `L${d.line}:${d.column}` : '';
          return `<div class="pg-diag is-${d.severity}">
            <span class="pg-diag-code">${escapeHtml(d.code || d.severity)}</span>
            ${loc ? `<span class="pg-diag-loc">${escapeHtml(loc)}</span>` : ''}
            <span class="pg-diag-msg">${escapeHtml(d.message)}</span>
          </div>`;
        })
        .join('');
    }

    renderTypes(types) {
      if (!this.els.typesBar) return;
      if (!types || types.length === 0) {
        this.els.typesBar.hidden = true;
        return;
      }
      this.els.typesBar.hidden = false;
      this.els.typesBar.innerHTML =
        '<span class="pg-types-label">Inferred types (mu):</span>' +
        types
          .slice(0, 8)
          .map((t) => `<code class="pg-type-chip"><span class="pg-type-name">${escapeHtml(t.name)}</span> :: ${escapeHtml(t.signature)}</code>`)
          .join('');
    }

    renderOutputPanels(targets, outputs) {
      if (!this.els.outputsWrap) return;
      this.els.outputsWrap.className = 'pg-outputs is-' + this.viewMode;
      this.els.outputsWrap.innerHTML = '';

      targets.forEach((tid) => {
        const meta = TARGETS_META[tid];
        const out = outputs[tid] || { ok: false, error: 'Loading...', code: '', filename: '' };
        const panel = document.createElement('div');
        panel.className = 'code-window is-target pg-out-panel';
        panel.style.setProperty('--panel-color', meta.color);
        panel.style.setProperty('--panel-rgb', meta.rgb);

        const bodyHtml = out.ok
          ? highlightCode(out.code, meta.lang)
          : `<span class="pg-out-error">${escapeHtml(out.error || 'Target does not support this module (e.g., pure GPU WGSL excludes Effect/String).')}</span>`;

        const msLabel = out.ms != null ? `${out.ms} ms` : '';
        panel.innerHTML = `
          <div class="code-window-bar">
            <span class="code-filename">
              <span class="gem-dot" style="--pill-color:${meta.color}" aria-hidden="true"></span>
              <span>${escapeHtml(out.filename || meta.name)}</span>
            </span>
            <div class="pg-bar-right">
              ${msLabel ? `<span class="pg-ms-pill">${escapeHtml(msLabel)}</span>` : ''}
              <span class="target-badge is-${meta.badgeKind}">${escapeHtml(meta.badge)}</span>
              ${out.ok ? `<button type="button" class="copy-btn pg-copy-out">Copy</button>` : ''}
            </div>
          </div>
          <pre class="pg-code-pre"><code>${bodyHtml}</code></pre>
          <div class="code-window-foot">${escapeHtml(meta.note)}</div>
        `;

        const copyBtn = panel.querySelector('.pg-copy-out');
        if (copyBtn) {
          copyBtn.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(out.code);
              copyBtn.textContent = 'Copied';
              copyBtn.classList.add('is-copied');
              setTimeout(() => {
                copyBtn.textContent = 'Copy';
                copyBtn.classList.remove('is-copied');
              }, 1500);
            } catch (_) {}
          });
        }

        this.els.outputsWrap.appendChild(panel);
      });
    }
  }

  window.PureScriptPlayground = {
    TARGETS_META,
    init: (opts) => new PlaygroundController(opts),
  };
})();
