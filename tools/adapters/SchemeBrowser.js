// Browser-safe registration for PureScript Chez Scheme backend (purescm)
export const registerSchemeBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  root.backends = root.backends || {};
  root.backends.scheme = {
    compile: (corefnEntries, foreignEntries, mainModule, opts) => {
      try {
        return compileFn(corefnEntries || [])(foreignEntries || [])(mainModule || "Main")(opts || {})();
      } catch (err) {
        return {
          ok: false,
          error: err && err.message ? String(err.message) : String(err),
          filename: "",
          code: "",
          runnableBundle: "",
        };
      }
    },
  };
};
