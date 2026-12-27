// Browser-safe in-memory shim for PureScript.Backend.Optimizer.Cache
// Zero Node.js imports (replaces v8/fs/path/node:perf_hooks/process).
const ramCache = new Map();
let currentBuildModules = new Set();
let maxRamCacheBytes = 64 * 1024 * 1024;

export const setPurmetaCacheBudgetBytes = (bytes) => () => {
  const prev = maxRamCacheBytes;
  maxRamCacheBytes = bytes;
  return prev;
};

export const setPurmetaStatsEnabled = () => () => {};
export const readPurmetaStatsJson = () => "null";

export const beginPurmetaBuild = function () {
  ramCache.clear();
  currentBuildModules = new Set();
};

export const writePurmetaSyncImpl = function (moduleName) {
  return function (data) {
    return function () {
      currentBuildModules.add(moduleName);
      ramCache.set(moduleName, data);
    };
  };
};

export const readPurmetaSyncImpl = function (moduleName) {
  return function (just) {
    return function (nothing) {
      return function () {
        if (!currentBuildModules.has(moduleName)) return nothing;
        const hit = ramCache.get(moduleName);
        return hit === undefined ? nothing : just(hit);
      };
    };
  };
};

export const nowMillis = () =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

export const writeAllocProfileImpl = () => () => {};
export const clearPurmetaCacheImpl = function () {
  ramCache.clear();
};
export const trimPurmetaCacheImpl = function () {};
export const logMemoryImpl = () => () => {};

