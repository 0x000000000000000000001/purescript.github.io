export const registerRustBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  const backends = (root.backends = root.backends || {});
  backends.rust = {
    compile(corefnEntries, foreignEntries, mainModule, _opts) {
      try {
        return compileFn(corefnEntries || [])(foreignEntries || [])(mainModule || "Main")();
      } catch (err) {
        return {
          ok: false,
          error: String(err && err.message ? err.message : err),
          filename: "main.rs",
          code: "",
          runnableBundle: "",
        };
      }
    },
  };
};
