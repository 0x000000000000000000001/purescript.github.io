// Browser-safe registration shim for pypurs compiler backend.
export const registerPythonBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  root.backends = root.backends || {};
  root.backends.python = {
    compile: (corefnEntries, foreignEntries, mainModule, opts) =>
      compileFn(corefnEntries || [])(foreignEntries || [])(mainModule || "Main")(opts || {})(),
  };
};
