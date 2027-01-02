/**
 * PureScript Act II In-Browser Multi-Backend Compiler Worker
 * 100% client-side, zero backend servers.
 *
 * Loads:
 * - mu-core.mjs (mu PureScript frontend compiled by purjs)
 * - stdlib-externs.json.gz (259 precompiled stdlib + Purwgsl + TryPureScript interfaces)
 * - stdlib-corefn.json.gz (loaded lazily on first backend codegen)
 * - backends/<target>.mjs (each PureScript compiler compiled by purjs, loaded on demand)
 */

const BASE_URL = new URL('../playground/', import.meta.url);
const ASSET_VERSION = (() => {
  try {
    return new URL(import.meta.url).searchParams.get('v') || '';
  } catch (_) {
    return '';
  }
})();

const BACKEND_FILES = {
  js: 'backends/js.mjs.gz',
  rust: 'backends/rust.mjs.gz',
  go: 'backends/go.mjs.gz',
  java: 'backends/java.mjs.gz',
  dotnet: 'backends/dotnet.mjs.gz',
  erlang: 'backends/erlang.mjs.gz',
  ruby: 'backends/ruby.mjs.gz',
  python: 'backends/python.mjs.gz',
  php: 'backends/php.mjs.gz',
  wgsl: 'backends/wgsl.mjs.gz',
  scheme: 'backends/scheme.mjs.gz',
};

let muReadyPromise = null;
let corefnReadyPromise = null;
const backendLoadPromises = new Map();

let stdlibDeps = {};
let stdlibModuleCount = 0;
let stdlibCorefn = null;
let stdlibForeignJs = null;

// Cache last mu compilation by source text so switching targets is instant (0ms frontend!)
let lastSource = null;
let lastMuResult = null;
let lastTransitiveSource = null;
let lastTransitiveCache = null;

async function fetchGzipText(relPath) {
  const url = new URL(relPath, BASE_URL);
  if (ASSET_VERSION && !url.searchParams.has('v')) {
    url.searchParams.set('v', ASSET_VERSION);
  }
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${relPath}: HTTP ${resp.status}`);
  }
  const buf = await resp.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip) {
    return new TextDecoder().decode(bytes);
  }
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).text();
  }
  throw new Error('Browser does not support DecompressionStream("gzip")');
}

async function fetchGzipJson(relPath) {
  return JSON.parse(await fetchGzipText(relPath));
}

async function importGzipModule(relPath) {
  const code = await fetchGzipText(relPath);
  const blobUrl = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    await import(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function ensureMuReady() {
  if (muReadyPromise) return muReadyPromise;
  muReadyPromise = (async () => {
    const t0 = performance.now();
    self.postMessage({ type: 'status', stage: 'loading-mu', message: 'Loading mu frontend + stdlib externs...' });
    const [extData] = await Promise.all([
      fetchGzipJson('stdlib-externs.json.gz'),
      importGzipModule('mu-core.mjs.gz'),
    ]);
    const api = globalThis.__PS_PLAYGROUND__ && globalThis.__PS_PLAYGROUND__.mu;
    if (!api) throw new Error('mu-core.mjs did not register __PS_PLAYGROUND__.mu');
    const initRes = api.initBase(extData.entries);
    if (!initRes.ok) throw new Error('mu.initBase failed: ' + initRes.error);
    stdlibDeps = extData.deps || {};
    stdlibModuleCount = initRes.moduleCount || extData.entries.length;
    return {
      api,
      bootMs: Math.round(performance.now() - t0),
      moduleCount: stdlibModuleCount,
    };
  })();
  return muReadyPromise;
}

async function ensureCorefnReady() {
  if (corefnReadyPromise) return corefnReadyPromise;
  corefnReadyPromise = (async () => {
    const data = await fetchGzipJson('stdlib-corefn.json.gz');
    stdlibCorefn = data.corefn || {};
    stdlibForeignJs = data.foreignJs || {};
    return data;
  })();
  return corefnReadyPromise;
}

let activeCompiles = 0;
let prefetchStarted = false;

async function ensureBackendReady(targetId, silent) {
  const rel = BACKEND_FILES[targetId];
  if (!rel) throw new Error(`Unknown backend target: ${targetId}`);
  if (backendLoadPromises.has(targetId)) {
    return backendLoadPromises.get(targetId);
  }
  const p = (async () => {
    const t0 = performance.now();
    if (!silent) {
      self.postMessage({ type: 'status', stage: 'loading-backend', target: targetId, message: `Loading ${targetId} compiler...` });
    }
    await Promise.all([
      ensureCorefnReady(),
      importGzipModule(rel),
    ]);
    const backend =
      globalThis.__PS_PLAYGROUND__ &&
      globalThis.__PS_PLAYGROUND__.backends &&
      globalThis.__PS_PLAYGROUND__.backends[targetId];
    if (!backend) {
      throw new Error(`Backend chunk ${rel} did not register __PS_PLAYGROUND__.backends.${targetId}`);
    }
    return { backend, loadMs: Math.round(performance.now() - t0) };
  })();
  backendLoadPromises.set(targetId, p);
  return p;
}

const workerSleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function handlePrefetch(targets) {
  if (prefetchStarted) return;
  prefetchStarted = true;
  const list = Array.isArray(targets) ? targets : Object.keys(BACKEND_FILES);
  try {
    await ensureMuReady();
    await ensureCorefnReady();
    for (let i = 0; i < list.length; i++) {
      const tid = list[i];
      if (!BACKEND_FILES[tid] || backendLoadPromises.has(tid)) continue;
      // Yield while an interactive user compile is running
      while (activeCompiles > 0) {
        await workerSleep(150);
      }
      try {
        await ensureBackendReady(tid, true);
        self.postMessage({ type: 'prefetched', target: tid });
      } catch (_) {
        // Ignore background prefetch errors; explicit user click will retry and surface errors
      }
      await workerSleep(120);
    }
  } catch (_) {}
}

function collectTransitiveClosure(directImports) {
  const visited = new Set();
  const order = [];
  function visit(modName) {
    if (visited.has(modName)) return;
    if (!stdlibCorefn || !Object.prototype.hasOwnProperty.call(stdlibCorefn, modName)) return;
    visited.add(modName);
    const deps = stdlibDeps[modName] || [];
    for (let i = 0; i < deps.length; i++) {
      visit(deps[i]);
    }
    order.push(modName);
  }
  for (let i = 0; i < directImports.length; i++) {
    visit(directImports[i]);
  }
  const corefnEntries = [];
  const foreignEntries = [];
  for (let i = 0; i < order.length; i++) {
    const m = order[i];
    corefnEntries.push({ modName: m, json: stdlibCorefn[m] });
    if (stdlibForeignJs && Object.prototype.hasOwnProperty.call(stdlibForeignJs, m)) {
      foreignEntries.push({ modName: m, source: stdlibForeignJs[m] });
    }
  }
  return { corefnEntries, foreignEntries, depCount: order.length };
}

function isMaybeWgsl(muRes) {
  if (!muRes || !muRes.ok) return false;
  const imports = muRes.imports || [];
  const incompatibleMod = /^(Effect|TryPureScript|Test\.|Data\.String|Data\.Array|Data\.List|Data\.Map|Data\.Set|Data\.Foldable|Data\.Traversable|Data\.Generic|Control\.MonadPlus)/;
  if (imports.some((m) => incompatibleMod.test(m))) return false;
  const types = muRes.types || [];
  if (types.some((t) => /\b(String|Char|Effect|Array)\b|\|/.test(t.signature || ''))) return false;
  return true;
}

async function handleCompile(msg) {
  const { reqId, source, targets, opts } = msg;
  const targetList = Array.isArray(targets) && targets.length > 0 ? targets : ['js'];
  activeCompiles++;

  try {
    const muInfo = await ensureMuReady();

    let muRes;
    let muMs = 0;
    let muCached = false;

    if (source === lastSource && lastMuResult) {
      muRes = lastMuResult;
      muCached = true;
    } else {
      const tMu = performance.now();
      muRes = muInfo.api.compile('Main.purs', source);
      muMs = Math.round((performance.now() - tMu) * 10) / 10;
      lastSource = source;
      lastMuResult = muRes;
      lastTransitiveSource = null;
      lastTransitiveCache = null;
    }

    if (!muRes.ok) {
      self.postMessage({
        type: 'result',
        reqId,
        ok: false,
        muMs,
        muCached,
        moduleCount: stdlibModuleCount,
        moduleName: '',
        diagnostics: muRes.diagnostics || [],
        types: [],
        outputs: {},
      });
      return;
    }

    // Load all requested backends (in parallel if compare mode!)
    const loadedBackends = await Promise.all(
      targetList.map(async (tid) => {
        const loaded = await ensureBackendReady(tid);
        return { tid, backend: loaded.backend };
      })
    );

    let transitive;
    if (lastTransitiveCache && lastTransitiveSource === source) {
      transitive = lastTransitiveCache;
    } else {
      const base = collectTransitiveClosure(muRes.imports || []);
      transitive = {
        corefnEntries: base.corefnEntries.concat([{ modName: muRes.moduleName, json: muRes.corefnJson }]),
        foreignEntries: base.foreignEntries,
        depCount: base.depCount,
      };
      if (lastSource === source) {
        lastTransitiveSource = source;
        lastTransitiveCache = transitive;
      }
    }

    const backendOpts = Object.assign(
      { wgslStage: '', wgslEntry: '', wgslParams: '', wgslItem: '' },
      opts || {}
    );

    const outputs = {};
    for (let i = 0; i < loadedBackends.length; i++) {
      const { tid, backend } = loadedBackends[i];
      const tB = performance.now();
      try {
        const res = backend.compile(
          transitive.corefnEntries,
          transitive.foreignEntries,
          muRes.moduleName,
          backendOpts
        );
        const backendMs = Math.round((performance.now() - tB) * 10) / 10;
        outputs[tid] = {
          ok: Boolean(res && res.ok),
          error: (res && res.error) || '',
          filename: (res && res.filename) || '',
          code: (res && res.code) || '',
          runnableBundle: (res && res.runnableBundle) || '',
          ms: backendMs,
          depCount: transitive.depCount,
        };
      } catch (err) {
        outputs[tid] = {
          ok: false,
          error: String(err && err.message ? err.message : err),
          filename: '',
          code: '',
          runnableBundle: '',
          ms: Math.round((performance.now() - tB) * 10) / 10,
          depCount: transitive.depCount,
        };
      }
    }

    let wgslSupported = false;
    if (Object.prototype.hasOwnProperty.call(outputs, 'wgsl')) {
      wgslSupported = Boolean(outputs.wgsl && outputs.wgsl.ok);
    } else if (isMaybeWgsl(muRes)) {
      const loadedWgsl =
        globalThis.__PS_PLAYGROUND__ &&
        globalThis.__PS_PLAYGROUND__.backends &&
        globalThis.__PS_PLAYGROUND__.backends.wgsl;
      if (loadedWgsl) {
        try {
          const probe = loadedWgsl.compile(
            transitive.corefnEntries,
            transitive.foreignEntries,
            muRes.moduleName,
            backendOpts
          );
          wgslSupported = Boolean(probe && probe.ok);
        } catch (_) {
          wgslSupported = false;
        }
      } else {
        wgslSupported = true;
      }
    }

    self.postMessage({
      type: 'result',
      reqId,
      ok: true,
      muMs,
      muCached,
      moduleCount: stdlibModuleCount,
      moduleName: muRes.moduleName,
      diagnostics: muRes.diagnostics || [],
      types: muRes.types || [],
      wgslSupported,
      outputs,
    });
  } catch (err) {
    self.postMessage({
      type: 'result',
      reqId,
      ok: false,
      muMs: 0,
      muCached: false,
      moduleCount: stdlibModuleCount,
      moduleName: '',
      diagnostics: [
        {
          severity: 'error',
          code: 'WorkerError',
          message: String(err && err.message ? err.message : err),
          line: 1,
          column: 1,
          endLine: 1,
          endColumn: 1,
        },
      ],
      types: [],
      outputs: {},
    });
  } finally {
    activeCompiles = Math.max(0, activeCompiles - 1);
  }
}

self.addEventListener('message', (ev) => {
  const msg = ev.data;
  if (!msg) return;
  if (msg.type === 'warmup') {
    ensureMuReady()
      .then((info) => {
        if (msg.target && BACKEND_FILES[msg.target]) {
          return ensureBackendReady(msg.target, false).then(() => info);
        }
        return info;
      })
      .then((info) => {
        self.postMessage({ type: 'ready', bootMs: info.bootMs, moduleCount: info.moduleCount });
      })
      .catch((err) => {
        self.postMessage({ type: 'error', message: String(err && err.message ? err.message : err) });
      });
  } else if (msg.type === 'compile') {
    handleCompile(msg);
  } else if (msg.type === 'prefetch') {
    handlePrefetch(msg.targets);
  }
});

