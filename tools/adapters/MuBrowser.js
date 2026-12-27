// Browser-safe MuPerfOps FFI + globalThis.__PS_PLAYGROUND__.mu registration
export const newNativePtrMemo = () => new Map();
export const nativePtrMemoApply = (m) => (f) => (v) => {
  if (v !== null && (typeof v === "object" || typeof v === "function")) {
    if (m.has(v)) return m.get(v);
    const r = f(v);
    m.set(v, r);
    return r;
  }
  return f(v);
};

export const newNativeStrInterner = () => new Map();
export const nativeStrIntern = (m) => (s) => {
  const hit = m.get(s);
  if (hit !== undefined) return hit;
  const id = "#" + m.size;
  m.set(s, id);
  return id;
};

export const joinStrings = (sep) => (xs) => xs.join(sep);
export const joinInts = (sep) => (xs) => xs.join(sep);
export const escapeJsonString = (s) => JSON.stringify(s).slice(1, -1);
export const escapeLine = (s) =>
  s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t");
export const unescapeLine = (s) => {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && i + 1 < s.length) {
      i++;
      const c = s[i];
      out += c === "n" ? "\n" : c === "r" ? "\r" : c === "t" ? "\t" : c;
    } else {
      out += s[i];
    }
  }
  return out;
};
export const splitLines = (s) => s.split("\n");
export const parseNumberImpl = (s) => {
  const v = Number(s);
  return Number.isFinite(v) ? { ok: true, value: v } : { ok: false, value: 0 };
};
export const parseHexIntImpl = (s) => {
  const cleaned = s.startsWith("0x") || s.startsWith("0X") ? s.slice(2) : s;
  const v = parseInt(cleaned, 16);
  return Number.isFinite(v) ? { ok: true, value: v | 0 } : { ok: false, value: 0 };
};
export const charFromCode = (c) => String.fromCodePoint(c);
export const newNativeCodePoints = (s) => {
  const cps = [];
  for (const ch of s) cps.push(ch.codePointAt(0));
  return { s, cps, isBmp: s.length === cps.length };
};
export const nativeCodePointsArray = (ncp) => ncp.cps;
export const nativeCodePointsSlice = (ncp) => (start) => (end) => {
  const s = Math.max(0, start);
  const e = Math.min(ncp.cps.length, end);
  if (s >= e) return "";
  if (ncp.isBmp) return ncp.s.slice(s, e);
  let out = "";
  for (let i = s; i < e; i++) out += String.fromCodePoint(ncp.cps[i]);
  return out;
};
export const codePointsToString = (cps) => {
  let out = "";
  for (let i = 0; i < cps.length; i++) out += String.fromCodePoint(cps[i]);
  return out;
};
export const isUnicodeLower = (cp) => /\p{Ll}/u.test(String.fromCodePoint(cp));
export const isUnicodeUpper = (cp) => /\p{Lu}/u.test(String.fromCodePoint(cp));
export const isUnicodeOp = (cp) =>
  cp >= 0x80 && /[\p{S}\p{P}]/u.test(String.fromCodePoint(cp));

export const buildDagPlan = (names) => (depCsvs) => {
  const n = names.length;
  const nameToIdx = new Map();
  for (let i = 0; i < n; i++) nameToIdx.set(names[i], i);
  const indegree = new Int32Array(n);
  const localDeps = Array.from({ length: n }, () => []);
  const rev = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    const seen = new Set([i]);
    if (depCsvs[i].length > 0) {
      for (const depName of depCsvs[i].split(",")) {
        const d = nameToIdx.get(depName);
        if (d !== undefined && !seen.has(d)) {
          seen.add(d);
          localDeps[i].push(d);
          indegree[i]++;
          rev[d].push(i);
        }
      }
    }
  }
  const ready = [];
  for (let i = 0; i < n; i++) if (indegree[i] === 0) ready.push(i);
  ready.sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
  const order = [];
  const posInOrder = new Int32Array(n);
  while (ready.length > 0) {
    const u = ready.shift();
    posInOrder[u] = order.length;
    order.push(u);
    let added = false;
    for (const v of rev[u]) {
      indegree[v]--;
      if (indegree[v] === 0) {
        ready.push(v);
        added = true;
      }
    }
    if (added) ready.sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
  }
  if (order.length < n) return { order: [-1], depOffsets: [0], depFlat: [] };
  const depOffsets = [0];
  const depFlat = [];
  for (let ni = 0; ni < n; ni++) {
    const orig = order[ni];
    for (const d of localDeps[orig]) depFlat.push(posInOrder[d]);
    depOffsets.push(depFlat.length);
  }
  return { order, depOffsets, depFlat };
};

export const computeAncestors = (depOffsets) => (depFlat) => (seeds) => {
  const n = depOffsets.length - 1;
  const visited = new Array(n > 0 ? n : 0).fill(false);
  const stack = [];
  for (const s of seeds) {
    if (s >= 0 && s < n && !visited[s]) {
      visited[s] = true;
      stack.push(s);
    }
  }
  while (stack.length > 0) {
    const u = stack.pop();
    const start = depOffsets[u];
    const end = depOffsets[u + 1];
    for (let k = start; k < end; k++) {
      const d = depFlat[k];
      if (d >= 0 && d < n && !visited[d]) {
        visited[d] = true;
        stack.push(d);
      }
    }
  }
  return visited;
};

export const registerMuApi = (initBaseFn) => (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  root.mu = {
    initBase: (entries) => initBaseFn(entries)(),
    compile: (filename, source) => compileFn(filename)(source)(),
  };
};

