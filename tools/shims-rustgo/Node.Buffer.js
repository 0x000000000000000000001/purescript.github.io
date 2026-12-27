// Browser-safe inert stub for Node.Buffer (zero node:buffer; unused at runtime in playground)
const unavail = () => { throw new Error("Node.Buffer unavailable in browser"); };
export const allocUnsafeImpl = unavail;
export const allocUnsafeSlowImpl = unavail;
export const freezeImpl = unavail;
export const thawImpl = unavail;
export const writeInternal = unavail;
export const writeStringInternal = unavail;
export const setAtOffsetImpl = unavail;
export const copyImpl = unavail;
export const fillImpl = unavail;
export const poolSize = () => 8192;
export const setPoolSizeImpl = () => {};
export const swap16Impl = unavail;
export const swap32Impl = unavail;
export const swap64Impl = unavail;
export const transcodeImpl = unavail;
