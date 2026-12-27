// Browser-safe registration for PureScript Erlang backend (purescript-backend-erl)
export const registerErlangBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  root.backends = root.backends || {};
  root.backends.erlang = {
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
