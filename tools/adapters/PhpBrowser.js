// Browser-safe registration shim for phpurs compiler backend.
export const registerPhpBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  root.backends = root.backends || {};
  root.backends.php = {
    compile: (corefnEntries, foreignEntries, mainModule, opts) =>
      compileFn(corefnEntries || [])(foreignEntries || [])(mainModule || "Main")(opts || {})(),
  };
};
