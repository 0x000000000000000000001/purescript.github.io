// Pure-JS browser-safe shim for Phpurs.Hash (zero node:crypto).
export const fingerprintBytesImpl = (bytes) => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(0);
  for (let i = 0; i < arr.length; i++) {
    h1 = Math.imul(h1 ^ arr[i], 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ arr[i], 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
};

