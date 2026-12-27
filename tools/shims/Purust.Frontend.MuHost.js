// Browser-safe shim for Purust.Frontend.MuHost (zero node:fs / node:path / node:crypto).
export const readTextFile = () => () => ({ ok: false, value: "", error: "browser" });
export const readTextFilesPar = (ps) => () => ps.map((p) => ({ path: p, ok: false, value: "", error: "browser" }));
export const statFilesPar = (ps) => () => ps.map((p) => ({ path: p, exists: false, mtimeNs: "", size: 0 }));
export const writeTextFile = () => () => () => ({ ok: false, error: "browser" });
export const writeFilesPar = () => () => ({ ok: false, error: "browser" });
export const writeOutputsPar = () => () => () => () => ({ ok: false, error: "browser" });
export const mkdirAll = () => () => ({ ok: true, error: "" });
export const fileExists = () => () => false;
export const hasCorefnOutput = () => () => false;
export const printLine = () => () => {};
export const printErrLine = () => () => {};
export const printCompiledSummary = () => () => () => () => {};
export const packExistingKeys = () => () => [];
export const readPackEntries = () => (ks) => () => ks.map((k) => ({ path: k, ok: false, value: "", error: "browser" }));
export const writePackEntries = () => () => () => () => ({ ok: true, error: "" });
export const writeColdCache = () => () => () => () => () => () => () => ({ ok: true, error: "" });
export const startAsyncOutputWriter = () => () => 0;
export const enqueueOutputFile = () => () => () => "";
export const flushAsyncOutputWriter = () => () => ({ ok: true, error: "" });
export const sha256Hex = () => "";
export const expandGlobs = () => () => [];
export const parMap = (f) => (xs) => xs.map(f);
export const runDag = (_tok) => (_depOffsets) => (_depFlat) => (priorities) => (initEnv) => (worker) => (commit) => (isErr) => {
  const n = priorities.length;
  const out = new Array(n);
  let env = initEnv;
  for (let i = 0; i < n; i++) {
    const res = worker(env)(i);
    if (isErr(res)) return [res];
    out[i] = res;
    env = commit(res)(env);
  }
  return out;
};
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
export const escapeLine = (s) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t");
export const unescapeLine = (s) => {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && i + 1 < s.length) {
      i++;
      const c = s[i];
      out += c === "n" ? "\n" : c === "r" ? "\r" : c === "t" ? "\t" : c;
    } else out += s[i];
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
export const isUnicodeLower = (cp) => /\p{Ll}|\p{Lm}|\p{Lo}/u.test(String.fromCodePoint(cp));
export const isUnicodeUpper = (cp) => /\p{Lu}|\p{Lt}/u.test(String.fromCodePoint(cp));
export const isUnicodeOp = (cp) => /\p{S}|\p{P}/u.test(String.fromCodePoint(cp));
export const buildDagPlan = () => () => ({ order: [], depOffsets: [0], depFlat: [] });
export const computeAncestors = () => () => () => [];
export const tryFastSpagoScope = () => () => () => () => () => () => () => () => ({ hit: false, files: [], packageDirs: [], censorWarnings: [] });
export const saveFastSpagoScope = () => () => () => () => () => () => () => () => () => () => {};
export const newMuLock = () => ({});
export const withMuLockImpl = (_lock) => (action) => () => action()();
export const enableBatchMode = () => {};

