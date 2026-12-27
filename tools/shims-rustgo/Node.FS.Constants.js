// Browser-safe shim for Node.FS.Constants (zero node:fs)
export const f_OK = 0;
export const r_OK = 4;
export const w_OK = 2;
export const x_OK = 1;
export const copyFile_EXCL = 1;
export const copyFile_FICLONE = 2;
export const copyFile_FICLONE_FORCE = 4;
export const appendCopyMode = (l, r) => l | r;
