// Browser-safe shim for PureScript.Backend.Optimizer.FfiSupport
// Drops fs/path imports (findFfiFileImpl is never used in browser playground).
export const hashString = (str) => {
  let hash = 5381;
  let i = str.length;
  while (i) {
    hash = (hash * 33) ^ str.charCodeAt(--i);
  }
  return (hash >>> 0).toString();
};

export const hashStringWithSuffix = (str) => (suffix) => hashString(str + suffix);

export const newStringBuilderImpl = () => ({ parts: [] });
export const newCompactBuilderImpl = () => ({ parts: [] });

export const pushStringBuilderImpl = (builder) => (chunk) => {
  builder.parts.push(chunk);
  return builder;
};

export const finishStringBuilderImpl = (builder) => builder.parts.join("");

export const finishCompactSpecKeyImpl = (builder) => {
  const raw = builder.parts.join("");
  if (raw.length <= 192) return raw;
  return "#k_" + hashString(raw) + "_" + hashString(raw + "#2") + "_" + hashString(raw + "#3");
};

export const findFfiFileImpl = () => () => () => () => () => () => null;

export const compareStringImpl = (lt) => (eq) => (gt) => (x) => (y) =>
  x < y ? lt : x > y ? gt : eq;

export const compareIntImpl = (lt) => (eq) => (gt) => (x) => (y) =>
  x < y ? lt : x > y ? gt : eq;

