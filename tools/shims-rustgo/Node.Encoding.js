// Browser-safe shim for Node.Encoding (zero node:buffer)
const te = new TextEncoder();
export const byteLengthImpl = (str, _enc) => te.encode(str).length;
