// Browser-safe shim for Node.Path (zero node:path)
export const sep = "/";
export const delimiter = ":";
export const isAbsolute = (p) => p.startsWith("/");
export const normalize = (p) => p.replace(/\/+/g, "/");
export const concat = (segments) => normalize(segments.join("/"));
export const resolve = (from) => (to) => () => concat(from.concat([to]));
export const relative = (_from) => (to) => to;
export const dirname = (p) => {
  const i = p.lastIndexOf("/");
  return i <= 0 ? (i === 0 ? "/" : ".") : p.slice(0, i);
};
export const basename = (p) => {
  const i = p.lastIndexOf("/");
  return i < 0 ? p : p.slice(i + 1);
};
export const basenameWithoutExt = (p) => (ext) => {
  const b = basename(p);
  return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b;
};
export const extname = (p) => {
  const b = basename(p);
  const i = b.lastIndexOf(".");
  return i <= 0 ? "" : b.slice(i);
};
export const parse = (p) => {
  const dir = dirname(p);
  const base = basename(p);
  const ext = extname(p);
  const name = ext ? base.slice(0, -ext.length) : base;
  return { root: p.startsWith("/") ? "/" : "", dir, base, ext, name };
};
