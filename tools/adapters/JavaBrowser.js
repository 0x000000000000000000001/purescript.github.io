// Browser-safe registration shim for javapurs compiler backend.
export const registerJavaBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  const backends = (root.backends = root.backends || {});
  backends.java = {
    compile(corefnEntries, foreignEntries, mainModule, opts) {
      try {
        return compileFn(corefnEntries || [])(foreignEntries || [])(mainModule || "Main")(opts || {})();
      } catch (err) {
        return {
          ok: false,
          error: String(err && err.message ? err.message : err),
          filename: (mainModule || "Main") + ".java",
          code: "",
          runnableBundle: "",
        };
      }
    },
  };
};
