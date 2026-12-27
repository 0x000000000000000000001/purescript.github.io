// Browser-safe registration for Purwgsl (WGSL backend) on globalThis.__PS_PLAYGROUND__.backends.wgsl
export const registerWgslBackend = (compileFn) => () => {
  const root = (globalThis.__PS_PLAYGROUND__ = globalThis.__PS_PLAYGROUND__ || {});
  const backends = (root.backends = root.backends || {});
  backends.wgsl = {
    compile(corefnEntries, foreignEntries, mainModule, opts) {
      try {
        const normCorefn = Array.isArray(corefnEntries) ? corefnEntries : [];
        const normForeign = Array.isArray(foreignEntries) ? foreignEntries : [];
        const normMain = typeof mainModule === "string" && mainModule.length > 0 ? mainModule : "Main";
        const normOpts = {
          wgslStage: opts && typeof opts.wgslStage === "string" ? opts.wgslStage : "",
          wgslEntry: opts && typeof opts.wgslEntry === "string" ? opts.wgslEntry : "",
          wgslParams: opts && typeof opts.wgslParams === "string" ? opts.wgslParams : "",
          wgslItem: opts && typeof opts.wgslItem === "string" ? opts.wgslItem : "",
        };
        return compileFn(normCorefn)(normForeign)(normMain)(normOpts)();
      } catch (err) {
        return {
          ok: false,
          error: String(err && err.message ? err.message : err),
          filename: "",
          code: "",
          runnableBundle: "",
        };
      }
    },
  };
};
