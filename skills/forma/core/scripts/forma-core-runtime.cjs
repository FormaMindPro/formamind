'use strict';

/**
 * forma-core-runtime.cjs - Cross-platform in-process WebAssembly runtime for forma-core.
 *
 * Runs `forma-core.wasm` (WASI Preview 1) directly inside Node.js using a minimal,
 * zero-warning pure-JS `wasi_snapshot_preview1` host shim (in-memory stdin/stdout/stderr,
 * compiled WebAssembly.Module cache, safe host preopen mapping).
 *
 * Resolution order (unless FORMA_DISABLE_NATIVE === '1'):
 *   1. `health` subcommand -> built-in Node.js `os.totalmem()` / `os.freemem()` (< 0.1 ms).
 *   2. `forma-core.wasm` in `<root>/.forma/bin/forma-core.wasm` or protocol `native/bin/forma-core.wasm`.
 *   3. Legacy native binary `<root>/.forma/bin/forma-core(.exe)` (only when `.wasm` is absent).
 *
 * ASCII only (prohibition 19), zero external dependencies, zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const WASM_NAME = 'forma-core.wasm';
const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const BYTES_PER_GIB = 1024 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 5000;

const EBADF = 8;
const EINVAL = 28;
const ENOENT = 44;
const ENOTDIR = 54;
const ENOSYS = 52;
const EEXIST = 20;
const EISDIR = 31;
const EACCES = 2;

const FILETYPE_UNKNOWN = 0;
const FILETYPE_CHARACTER_DEVICE = 2;
const FILETYPE_DIRECTORY = 3;
const FILETYPE_REGULAR_FILE = 4;

const PREOPENTYPE_DIR = 0;

const RIGHTS_ALL = (1n << 29n) - 1n;

const _moduleCache = new Map();
const _encoder = new TextEncoder();
const _decoder = new TextDecoder('utf-8', { fatal: false });

function round2(v) {
  return Math.round(v * 100) / 100;
}

function classifyHealth(memUsedPct, memAvailableGb, swapUsedPct) {
  if (!Number.isFinite(memUsedPct) || !Number.isFinite(memAvailableGb) || !Number.isFinite(swapUsedPct)) {
    return 'UNKNOWN';
  }
  if (memUsedPct >= 92 || memAvailableGb < 1.5 || swapUsedPct >= 90) return 'CRITICAL';
  if (memUsedPct >= 82 || memAvailableGb < 3.0 || swapUsedPct >= 75) return 'WARNING';
  return 'OK';
}

/** Fast in-process host RAM health report matching `forma-core health --json` schema. */
function runHealthJson() {
  const t0 = performance.now();
  try {
    const total = os.totalmem();
    const free = os.freemem();
    if (!Number.isFinite(total) || total <= 0) {
      return {
        status: 'UNKNOWN',
        platform: process.platform,
        mem_total_gb: null,
        mem_available_gb: null,
        mem_used_pct: null,
        swap_used_pct: null,
        reason: 'total physical memory reported as zero',
        elapsed_ms: round2(performance.now() - t0),
      };
    }
    const avail = Math.min(Math.max(free, 0), total);
    const usedPct = ((total - avail) / total) * 100;
    const totalGb = total / BYTES_PER_GIB;
    const availGb = avail / BYTES_PER_GIB;
    const swapUsedPct = 0;
    return {
      status: classifyHealth(usedPct, availGb, swapUsedPct),
      platform: process.platform === 'win32' ? 'windows' : (process.platform === 'darwin' ? 'macos' : process.platform),
      mem_total_gb: round2(totalGb),
      mem_available_gb: round2(availGb),
      mem_used_pct: round2(usedPct),
      swap_used_pct: swapUsedPct,
      elapsed_ms: round2(performance.now() - t0),
    };
  } catch (err) {
    return {
      status: 'UNKNOWN',
      platform: process.platform,
      mem_total_gb: null,
      mem_available_gb: null,
      mem_used_pct: null,
      swap_used_pct: null,
      reason: String((err && err.message) || err),
      elapsed_ms: round2(performance.now() - t0),
    };
  }
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function resolveCandidateRoots(root) {
  const list = [];
  if (root) list.push(path.resolve(String(root)));
  const envRoot = process.env.CLAUDE_PROJECT_DIR || process.env.ZCODE_PROJECT_DIR || '';
  if (envRoot) {
    const r = path.resolve(envRoot);
    if (!list.includes(r)) list.push(r);
  }
  const cwd = path.resolve(process.cwd());
  if (!list.includes(cwd)) list.push(cwd);
  return list;
}

/** Resolve forma-core.wasm path unless FORMA_DISABLE_NATIVE === '1'. */
function findCoreWasm(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  for (const base of resolveCandidateRoots(root)) {
    const c1 = path.join(base, '.forma', 'bin', WASM_NAME);
    if (isFile(c1)) return c1;
    const c2 = path.join(base, '.forma', 'protocol', 'native', 'bin', WASM_NAME);
    if (isFile(c2)) return c2;
    const c3 = path.join(base, 'native', 'bin', WASM_NAME);
    if (isFile(c3)) return c3;
  }
  // Relative to this script (installed under .forma/scripts or protocol skills/forma/core/scripts).
  const rel1 = path.resolve(__dirname, '..', 'bin', WASM_NAME);
  if (isFile(rel1)) return rel1;
  const rel2 = path.resolve(__dirname, '..', '..', '..', '..', 'native', 'bin', WASM_NAME);
  if (isFile(rel2)) return rel2;
  return null;
}

/** Resolve legacy native forma-core(.exe) binary unless FORMA_DISABLE_NATIVE === '1'. */
function findCoreBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  for (const base of resolveCandidateRoots(root)) {
    const c = path.join(base, '.forma', 'bin', NATIVE_BIN_NAME);
    if (isFile(c)) return c;
  }
  return null;
}

function getCompiledModule(wasmPath) {
  const st = fs.statSync(wasmPath);
  const key = `${wasmPath}|${st.mtimeMs}|${st.size}`;
  const cached = _moduleCache.get(key);
  if (cached) return cached;
  const bytes = fs.readFileSync(wasmPath);
  const mod = new WebAssembly.Module(bytes);
  _moduleCache.set(key, mod);
  return mod;
}

function errnoFromNodeError(err) {
  const code = err && err.code;
  if (code === 'ENOENT') return ENOENT;
  if (code === 'ENOTDIR') return ENOTDIR;
  if (code === 'EISDIR') return EISDIR;
  if (code === 'EEXIST') return EEXIST;
  if (code === 'EACCES' || code === 'EPERM') return EACCES;
  if (code === 'EBADF') return EBADF;
  return EINVAL;
}

function filetypeFromStat(st) {
  if (st.isDirectory()) return FILETYPE_DIRECTORY;
  if (st.isFile()) return FILETYPE_REGULAR_FILE;
  if (st.isCharacterDevice()) return FILETYPE_CHARACTER_DEVICE;
  return FILETYPE_UNKNOWN;
}

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function mapHostPathToGuest(rawPath, preopenHost) {
  const s = String(rawPath || '');
  if (!s) return s;
  const abs = path.resolve(preopenHost, s);
  const rel = path.relative(preopenHost, abs);
  if (!rel) return '.';
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    return toPosix(abs);
  }
  return toPosix(rel);
}

/**
 * Translate absolute Windows/host path arguments into POSIX paths relative to `preopenHost`
 * so `forma-core.wasm` (`wasm32-wasip1` POSIX std::path) can open them via preopen `.`.
 */
function adaptArgsForWasi(args, preopenHost) {
  const out = [];
  const pathFlags = new Set(['--root', '--file', '--state']);
  for (let i = 0; i < args.length; i += 1) {
    const a = String(args[i]);
    if (pathFlags.has(a) && i + 1 < args.length) {
      out.push(a);
      out.push(mapHostPathToGuest(args[i + 1], preopenHost));
      i += 1;
      continue;
    }
    if (a.startsWith('--root=')) {
      out.push(`--root=${mapHostPathToGuest(a.slice(7), preopenHost)}`);
      continue;
    }
    if (a.startsWith('--file=')) {
      out.push(`--file=${mapHostPathToGuest(a.slice(7), preopenHost)}`);
      continue;
    }
    if (a.startsWith('--state=')) {
      out.push(`--state=${mapHostPathToGuest(a.slice(8), preopenHost)}`);
      continue;
    }
    if ((a === 'digest' || a === 'transcript' || a === 'graph') && i + 1 < args.length && !String(args[i + 1]).startsWith('-')) {
      out.push(a);
      out.push(mapHostPathToGuest(args[i + 1], preopenHost));
      i += 1;
      continue;
    }
    out.push(a);
  }
  return out;
}

function adaptGuardPayloadForWasi(inputBuf, preopenHost) {
  try {
    const text = inputBuf.toString('utf8');
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return inputBuf;
    let changed = false;
    if (typeof obj.cwd === 'string' && obj.cwd.trim()) {
      const mapped = mapHostPathToGuest(obj.cwd, preopenHost);
      if (mapped !== obj.cwd) { obj.cwd = mapped; changed = true; }
    }
    if (Array.isArray(obj.workspacePaths)) {
      const next = obj.workspacePaths.map((p) => (typeof p === 'string' ? mapHostPathToGuest(p, preopenHost) : p));
      if (next.some((v, idx) => v !== obj.workspacePaths[idx])) { obj.workspacePaths = next; changed = true; }
    }
    return changed ? Buffer.from(JSON.stringify(obj), 'utf8') : inputBuf;
  } catch {
    return inputBuf;
  }
}

/**
 * Minimal synchronous in-process `wasi_snapshot_preview1` runner.
 * Captures stdout/stderr in memory, never emits Node ExperimentalWarning, never spawns OS processes.
 */
function runWasmWasi(wasmPath, args, opts = {}) {
  const mod = getCompiledModule(wasmPath);
  const preopenHost = path.resolve((opts && opts.cwd) || process.cwd());
  let stdinBuf = Buffer.isBuffer(opts.input)
    ? opts.input
    : Buffer.from(String(opts.input || ''), 'utf8');
  if (Array.isArray(args) && args[0] === 'guard' && stdinBuf.length > 0) {
    stdinBuf = adaptGuardPayloadForWasi(stdinBuf, preopenHost);
  }
  let stdinOffset = 0;
  const stdoutChunks = [];
  const stderrChunks = [];

  const wasiArgs = ['forma-core', ...adaptArgsForWasi(args || [], preopenHost)];
  const envObj = opts.env && typeof opts.env === 'object' ? opts.env : process.env;
  const envEntries = [];
  for (const [k, v] of Object.entries(envObj)) {
    if (typeof v === 'string') envEntries.push(`${k}=${v}`);
  }

  let memory = null;
  let exitCode = 0;

  // Open fd table: 0=stdin, 1=stdout, 2=stderr, 3=preopen root "."
  let nextFd = 4;
  const openFds = new Map();
  openFds.set(3, { kind: 'dir', path: preopenHost, isPreopen: true, dirents: null });

  const view = () => new DataView(memory.buffer);
  const bytes = () => new Uint8Array(memory.buffer);

  function readStr(ptr, len) {
    return _decoder.decode(bytes().subarray(ptr, ptr + len));
  }

  function resolveGuestPath(baseDir, rawGuest) {
    const clean = String(rawGuest || '').replace(/\0/g, '').replace(/\\/g, '/');
    if (!clean || clean === '.') return baseDir;
    const basePosix = baseDir.replace(/\\/g, '/').replace(/\/+$/, '');
    // Preserve host-absolute paths (both Windows drive paths and POSIX absolute paths).
    if (/^[A-Za-z]:\//.test(clean)) return path.resolve(clean);
    if (clean === basePosix || clean.startsWith(`${basePosix}/`)) {
      return path.resolve(clean);
    }
    if (clean.startsWith('/')) {
      const stripped = clean.replace(/^\/+/, '');
      return path.resolve(baseDir, stripped);
    }
    return path.resolve(baseDir, clean);
  }

  function writeStat(dv, ptr, st) {
    dv.setBigUint64(ptr + 0, 0n, true); // dev
    dv.setBigUint64(ptr + 8, BigInt(st.ino || 0), true); // ino
    dv.setUint8(ptr + 16, filetypeFromStat(st));
    dv.setBigUint64(ptr + 24, BigInt(st.nlink || 1), true);
    dv.setBigUint64(ptr + 32, BigInt(st.size || 0), true);
    dv.setBigUint64(ptr + 40, BigInt(Math.floor(st.atimeMs || 0)) * 1000000n, true);
    dv.setBigUint64(ptr + 48, BigInt(Math.floor(st.mtimeMs || 0)) * 1000000n, true);
    dv.setBigUint64(ptr + 56, BigInt(Math.floor(st.ctimeMs || 0)) * 1000000n, true);
  }

  const wasiImports = {
    args_sizes_get(argcPtr, argvBufSizePtr) {
      const dv = view();
      let total = 0;
      for (const a of wasiArgs) total += _encoder.encode(a).length + 1;
      dv.setUint32(argcPtr, wasiArgs.length, true);
      dv.setUint32(argvBufSizePtr, total, true);
      return 0;
    },
    args_get(argvPtr, argvBufPtr) {
      const dv = view();
      const mem = bytes();
      let off = argvBufPtr;
      for (let i = 0; i < wasiArgs.length; i += 1) {
        dv.setUint32(argvPtr + i * 4, off, true);
        const enc = _encoder.encode(wasiArgs[i]);
        mem.set(enc, off);
        mem[off + enc.length] = 0;
        off += enc.length + 1;
      }
      return 0;
    },
    environ_sizes_get(countPtr, bufSizePtr) {
      const dv = view();
      let total = 0;
      for (const e of envEntries) total += _encoder.encode(e).length + 1;
      dv.setUint32(countPtr, envEntries.length, true);
      dv.setUint32(bufSizePtr, total, true);
      return 0;
    },
    environ_get(environPtr, environBufPtr) {
      const dv = view();
      const mem = bytes();
      let off = environBufPtr;
      for (let i = 0; i < envEntries.length; i += 1) {
        dv.setUint32(environPtr + i * 4, off, true);
        const enc = _encoder.encode(envEntries[i]);
        mem.set(enc, off);
        mem[off + enc.length] = 0;
        off += enc.length + 1;
      }
      return 0;
    },
    clock_time_get(clockId, _precision, timePtr) {
      const dv = view();
      const ns = clockId === 0
        ? BigInt(Date.now()) * 1000000n
        : process.hrtime.bigint();
      dv.setBigUint64(timePtr, ns, true);
      return 0;
    },
    random_get(bufPtr, bufLen) {
      const slice = bytes().subarray(bufPtr, bufPtr + bufLen);
      crypto.randomFillSync(slice);
      return 0;
    },
    proc_exit(code) {
      exitCode = Number(code) || 0;
      const err = new Error('WASI_EXIT');
      err.__wasiExit = true;
      throw err;
    },
    fd_prestat_get(fd, bufPtr) {
      if (fd !== 3) return EBADF;
      const dv = view();
      dv.setUint8(bufPtr, PREOPENTYPE_DIR);
      dv.setUint32(bufPtr + 4, 1, true); // len(".")
      return 0;
    },
    fd_prestat_dir_name(fd, pathPtr, pathLen) {
      if (fd !== 3) return EBADF;
      if (pathLen < 1) return EINVAL;
      bytes()[pathPtr] = 46; // '.'
      return 0;
    },
    fd_fdstat_get(fd, statPtr) {
      const dv = view();
      if (fd === 0 || fd === 1 || fd === 2) {
        dv.setUint8(statPtr, FILETYPE_CHARACTER_DEVICE);
        dv.setUint16(statPtr + 2, 0, true);
        dv.setBigUint64(statPtr + 8, RIGHTS_ALL, true);
        dv.setBigUint64(statPtr + 16, RIGHTS_ALL, true);
        return 0;
      }
      const entry = openFds.get(fd);
      if (!entry) return EBADF;
      dv.setUint8(statPtr, entry.kind === 'dir' ? FILETYPE_DIRECTORY : FILETYPE_REGULAR_FILE);
      dv.setUint16(statPtr + 2, 0, true);
      dv.setBigUint64(statPtr + 8, RIGHTS_ALL, true);
      dv.setBigUint64(statPtr + 16, RIGHTS_ALL, true);
      return 0;
    },
    fd_filestat_get(fd, bufPtr) {
      const dv = view();
      if (fd === 0 || fd === 1 || fd === 2) {
        dv.setBigUint64(bufPtr + 0, 0n, true);
        dv.setBigUint64(bufPtr + 8, 0n, true);
        dv.setUint8(bufPtr + 16, FILETYPE_CHARACTER_DEVICE);
        dv.setBigUint64(bufPtr + 24, 1n, true);
        dv.setBigUint64(bufPtr + 32, 0n, true);
        dv.setBigUint64(bufPtr + 40, 0n, true);
        dv.setBigUint64(bufPtr + 48, 0n, true);
        dv.setBigUint64(bufPtr + 56, 0n, true);
        return 0;
      }
      const entry = openFds.get(fd);
      if (!entry) return EBADF;
      try {
        const st = entry.kind === 'dir' ? fs.statSync(entry.path) : fs.fstatSync(entry.osFd);
        writeStat(dv, bufPtr, st);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    fd_write(fd, iovsPtr, iovsLen, nwrittenPtr) {
      const dv = view();
      const mem = bytes();
      let written = 0;
      if (fd === 1 || fd === 2) {
        const target = fd === 1 ? stdoutChunks : stderrChunks;
        for (let i = 0; i < iovsLen; i += 1) {
          const ptr = dv.getUint32(iovsPtr + i * 8, true);
          const len = dv.getUint32(iovsPtr + i * 8 + 4, true);
          if (len > 0) {
            target.push(Buffer.from(mem.subarray(ptr, ptr + len)));
            written += len;
          }
        }
        dv.setUint32(nwrittenPtr, written, true);
        return 0;
      }
      const entry = openFds.get(fd);
      if (!entry || entry.kind !== 'file') return EBADF;
      try {
        for (let i = 0; i < iovsLen; i += 1) {
          const ptr = dv.getUint32(iovsPtr + i * 8, true);
          const len = dv.getUint32(iovsPtr + i * 8 + 4, true);
          if (len > 0) {
            const buf = Buffer.from(mem.subarray(ptr, ptr + len));
            const n = fs.writeSync(entry.osFd, buf, 0, len, entry.append ? null : entry.pos);
            if (!entry.append) entry.pos += n;
            written += n;
          }
        }
        dv.setUint32(nwrittenPtr, written, true);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    fd_read(fd, iovsPtr, iovsLen, nreadPtr) {
      const dv = view();
      const mem = bytes();
      let total = 0;
      if (fd === 0) {
        for (let i = 0; i < iovsLen; i += 1) {
          const ptr = dv.getUint32(iovsPtr + i * 8, true);
          const len = dv.getUint32(iovsPtr + i * 8 + 4, true);
          const rem = stdinBuf.length - stdinOffset;
          if (rem <= 0) break;
          const n = Math.min(len, rem);
          mem.set(stdinBuf.subarray(stdinOffset, stdinOffset + n), ptr);
          stdinOffset += n;
          total += n;
          if (n < len) break;
        }
        dv.setUint32(nreadPtr, total, true);
        return 0;
      }
      const entry = openFds.get(fd);
      if (!entry || entry.kind !== 'file') return EBADF;
      try {
        for (let i = 0; i < iovsLen; i += 1) {
          const ptr = dv.getUint32(iovsPtr + i * 8, true);
          const len = dv.getUint32(iovsPtr + i * 8 + 4, true);
          if (len <= 0) continue;
          const tmp = Buffer.allocUnsafe(len);
          const n = fs.readSync(entry.osFd, tmp, 0, len, entry.pos);
          if (n > 0) {
            mem.set(tmp.subarray(0, n), ptr);
            entry.pos += n;
            total += n;
          }
          if (n < len) break;
        }
        dv.setUint32(nreadPtr, total, true);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    fd_seek(fd, offsetBig, whence, newOffsetPtr) {
      const entry = openFds.get(fd);
      if (!entry || entry.kind !== 'file') return EBADF;
      try {
        const offset = Number(offsetBig);
        const st = fs.fstatSync(entry.osFd);
        let next = entry.pos;
        if (whence === 0) next = offset;
        else if (whence === 1) next = entry.pos + offset;
        else if (whence === 2) next = st.size + offset;
        if (next < 0) return EINVAL;
        entry.pos = next;
        view().setBigUint64(newOffsetPtr, BigInt(entry.pos), true);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    fd_close(fd) {
      if (fd <= 2) return 0;
      const entry = openFds.get(fd);
      if (!entry) return EBADF;
      openFds.delete(fd);
      if (entry.kind === 'file') {
        try { fs.closeSync(entry.osFd); } catch { /* ignore */ }
      }
      return 0;
    },
    fd_readdir(fd, bufPtr, bufLen, cookieBig, bufUsedPtr) {
      const entry = openFds.get(fd);
      if (!entry || entry.kind !== 'dir') return EBADF;
      try {
        if (!entry.dirents) {
          const list = fs.readdirSync(entry.path, { withFileTypes: true });
          entry.dirents = list.map((d) => ({
            name: d.name,
            type: d.isDirectory() ? FILETYPE_DIRECTORY : (d.isFile() ? FILETYPE_REGULAR_FILE : FILETYPE_UNKNOWN),
          }));
        }
        const dv = view();
        const mem = bytes();
        let written = 0;
        let idx = Number(cookieBig);
        while (idx < entry.dirents.length) {
          const item = entry.dirents[idx];
          const nameBytes = _encoder.encode(item.name);
          const recSize = 24 + nameBytes.length;
          const rec = Buffer.allocUnsafe(recSize);
          rec.writeBigUInt64LE(BigInt(idx + 1), 0); // d_next
          rec.writeBigUInt64LE(BigInt(idx + 1), 8); // d_ino
          rec.writeUInt32LE(nameBytes.length, 16);
          rec.writeUInt8(item.type, 20);
          rec.set(nameBytes, 24);
          const copyLen = Math.min(recSize, bufLen - written);
          if (copyLen <= 0) break;
          mem.set(rec.subarray(0, copyLen), bufPtr + written);
          written += copyLen;
          if (copyLen < recSize) break;
          idx += 1;
        }
        dv.setUint32(bufUsedPtr, written, true);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    path_open(dirFd, _dirFlags, pathPtr, pathLen, oflags, _fsRightsBase, _fsRightsInheriting, fdflags, openedFdPtr) {
      const dir = openFds.get(dirFd);
      if (!dir || dir.kind !== 'dir') return EBADF;
      const target = resolveGuestPath(dir.path, readStr(pathPtr, pathLen));
      const wantDir = (oflags & 2) !== 0;
      const creat = (oflags & 1) !== 0;
      const excl = (oflags & 4) !== 0;
      const trunc = (oflags & 8) !== 0;
      const append = (fdflags & 1) !== 0;
      try {
        if (wantDir) {
          const st = fs.statSync(target);
          if (!st.isDirectory()) return ENOTDIR;
          const fd = nextFd++;
          openFds.set(fd, { kind: 'dir', path: target, isPreopen: false, dirents: null });
          view().setUint32(openedFdPtr, fd, true);
          return 0;
        }
        let st = null;
        try { st = fs.statSync(target); } catch { st = null; }
        if (st && st.isDirectory()) {
          const fd = nextFd++;
          openFds.set(fd, { kind: 'dir', path: target, isPreopen: false, dirents: null });
          view().setUint32(openedFdPtr, fd, true);
          return 0;
        }
        let flags = fs.constants.O_RDWR;
        if (creat) flags |= fs.constants.O_CREAT;
        if (excl) flags |= fs.constants.O_EXCL;
        if (trunc) flags |= fs.constants.O_TRUNC;
        if (append) flags |= fs.constants.O_APPEND;
        let osFd;
        try {
          osFd = fs.openSync(target, flags, 0o666);
        } catch (err) {
          if (!creat && !trunc && !append && (err.code === 'EACCES' || err.code === 'EPERM' || err.code === 'EROFS')) {
            osFd = fs.openSync(target, fs.constants.O_RDONLY);
          } else {
            throw err;
          }
        }
        const fd = nextFd++;
        openFds.set(fd, { kind: 'file', path: target, osFd, pos: 0, append });
        view().setUint32(openedFdPtr, fd, true);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    path_filestat_get(dirFd, flags, pathPtr, pathLen, bufPtr) {
      const dir = openFds.get(dirFd);
      if (!dir || dir.kind !== 'dir') return EBADF;
      const target = resolveGuestPath(dir.path, readStr(pathPtr, pathLen));
      try {
        const st = (flags & 1) !== 0 ? fs.statSync(target) : fs.lstatSync(target);
        writeStat(view(), bufPtr, st);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    path_create_directory(dirFd, pathPtr, pathLen) {
      const dir = openFds.get(dirFd);
      if (!dir || dir.kind !== 'dir') return EBADF;
      const target = resolveGuestPath(dir.path, readStr(pathPtr, pathLen));
      try {
        fs.mkdirSync(target);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    path_unlink_file(dirFd, pathPtr, pathLen) {
      const dir = openFds.get(dirFd);
      if (!dir || dir.kind !== 'dir') return EBADF;
      const target = resolveGuestPath(dir.path, readStr(pathPtr, pathLen));
      try {
        fs.unlinkSync(target);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    path_rename(oldDirFd, oldPtr, oldLen, newDirFd, newPtr, newLen) {
      const d1 = openFds.get(oldDirFd);
      const d2 = openFds.get(newDirFd);
      if (!d1 || d1.kind !== 'dir' || !d2 || d2.kind !== 'dir') return EBADF;
      const src = resolveGuestPath(d1.path, readStr(oldPtr, oldLen));
      const dst = resolveGuestPath(d2.path, readStr(newPtr, newLen));
      try {
        fs.renameSync(src, dst);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
    path_readlink(dirFd, pathPtr, pathLen, bufPtr, bufLen, bufUsedPtr) {
      const dir = openFds.get(dirFd);
      if (!dir || dir.kind !== 'dir') return EBADF;
      const target = resolveGuestPath(dir.path, readStr(pathPtr, pathLen));
      try {
        const link = fs.readlinkSync(target);
        const enc = _encoder.encode(link);
        const n = Math.min(enc.length, bufLen);
        bytes().set(enc.subarray(0, n), bufPtr);
        view().setUint32(bufUsedPtr, n, true);
        return 0;
      } catch (err) {
        return errnoFromNodeError(err);
      }
    },
  };

  const inst = new WebAssembly.Instance(mod, { wasi_snapshot_preview1: wasiImports });
  memory = inst.exports.memory;
  try {
    inst.exports._start();
  } catch (err) {
    if (!err || !err.__wasiExit) {
      // Close any leaked OS file descriptors before returning error.
      for (const entry of openFds.values()) {
        if (entry.kind === 'file') {
          try { fs.closeSync(entry.osFd); } catch { /* ignore */ }
        }
      }
      return {
        status: null,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        error: err,
        engine: 'wasm',
      };
    }
  } finally {
    for (const entry of openFds.values()) {
      if (entry.kind === 'file') {
        try { fs.closeSync(entry.osFd); } catch { /* ignore */ }
      }
    }
  }

  return {
    status: exitCode,
    stdout: Buffer.concat(stdoutChunks).toString('utf8'),
    stderr: Buffer.concat(stderrChunks).toString('utf8'),
    error: null,
    engine: 'wasm',
  };
}

/**
 * Run forma-core using the fastest safe backend:
 *   1. Built-in Node.js `os` for `health`
 *   2. In-process `forma-core.wasm` (zero OS process, zero Windows security warning)
 *   3. Optional legacy `forma-core(.exe)` if `.wasm` is missing
 * Returns `{ status, stdout, stderr, error, engine }` or `null` when unavailable/disabled.
 */
function runFormaCore(root, args, opts = {}) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return null;
  const cmdArgs = Array.isArray(args) ? args : [];
  if (cmdArgs[0] === 'health') {
    const report = runHealthJson();
    return {
      status: report.status === 'UNKNOWN' ? 1 : 0,
      stdout: `${JSON.stringify(report)}\n`,
      stderr: '',
      error: null,
      engine: 'js-health',
    };
  }
  const wasmPath = findCoreWasm(root);
  if (wasmPath) {
    try {
      return runWasmWasi(wasmPath, cmdArgs, {
        cwd: (opts && opts.cwd) || root || process.cwd(),
        input: opts && opts.input,
        env: opts && opts.env,
      });
    } catch (err) {
      return { status: null, stdout: '', stderr: '', error: err, engine: 'wasm' };
    }
  }
  const binPath = findCoreBinary(root);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, cmdArgs, {
      input: opts && opts.input,
      encoding: 'utf8',
      cwd: (opts && opts.cwd) || root || process.cwd(),
      timeout: (opts && opts.timeout) || DEFAULT_TIMEOUT_MS,
      maxBuffer: opts && opts.maxBuffer,
      windowsHide: true,
    });
    return {
      status: r.status,
      stdout: r.stdout || '',
      stderr: r.stderr || '',
      error: r.error || null,
      engine: 'native',
    };
  } catch (err) {
    return { status: null, stdout: '', stderr: '', error: err, engine: 'native' };
  }
}

function hasFormaCore(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1') return false;
  return Boolean(findCoreWasm(root) || findCoreBinary(root));
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) {
    const assert = require('node:assert/strict');
    const root = path.resolve(process.cwd());
    const v = runFormaCore(root, ['--version']);
    assert.ok(v && v.status === 0 && /forma-core/.test(v.stdout), `version failed: ${JSON.stringify(v)}`);
    const h = runFormaCore(root, ['health', '--json']);
    assert.ok(h && h.engine === 'js-health' && JSON.parse(h.stdout).status, 'health failed');
    const gAllow = runFormaCore(root, ['guard', 'PreToolUse'], {
      cwd: root,
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'echo hello' }, cwd: root }),
    });
    assert.ok(gAllow && gAllow.status === 0 && JSON.parse(gAllow.stdout).decision === 'allow', `guard allow failed: ${JSON.stringify(gAllow)}`);
    const gDeny = runFormaCore(root, ['guard', 'PreToolUse'], {
      cwd: root,
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'rm -rf .devtool/features' }, cwd: root }),
    });
    assert.ok(gDeny && gDeny.status === 0 && JSON.parse(gDeny.stdout).decision === 'deny', `guard deny failed: ${JSON.stringify(gDeny)}`);
    console.log(JSON.stringify({ ok: true, engine: v.engine, version: v.stdout.trim(), health: JSON.parse(h.stdout).status }));
  } else {
    const r = runFormaCore(process.cwd(), argv, {
      input: fs.fstatSync(0).size > 0 ? fs.readFileSync(0) : '',
    });
    if (!r) {
      process.exit(127);
    }
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    process.exit(typeof r.status === 'number' ? r.status : 1);
  }
}

module.exports = {
  WASM_NAME,
  NATIVE_BIN_NAME,
  findCoreWasm,
  findCoreBinary,
  hasFormaCore,
  runHealthJson,
  runWasmWasi,
  runFormaCore,
};
