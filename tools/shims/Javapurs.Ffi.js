// Browser-safe inert shim for Javapurs.Ffi (zero node:fs / node:path / node:crypto).
export const describeImpl =
  (moduleName) =>
  () =>
  () =>
  () =>
  () =>
  () =>
  () =>
  () =>
  () => ({
    moduleName,
    json: "{}",
  });
