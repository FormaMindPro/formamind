// Multithreaded CRLF-normalized SHA-256 treeDigest for forma-core.
// Pure ASCII, standard library only plus crate::json.

use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Instant;

use crate::json::Json;

const DEFAULT_SKIP_DIRS: [&str; 3] = [".git", "node_modules", ".sessions"];
const DEFAULT_EXCLUDES: [&str; 1] = ["template.json"];

const SHA256_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const SHA256_INIT: [u32; 8] = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

struct Sha256 {
    state: [u32; 8],
    block: [u8; 64],
    block_len: usize,
    total_len: u64,
}

impl Sha256 {
    fn new() -> Self {
        Self {
            state: SHA256_INIT,
            block: [0u8; 64],
            block_len: 0,
            total_len: 0,
        }
    }

    fn update(&mut self, mut data: &[u8]) {
        self.total_len = self.total_len.wrapping_add(data.len() as u64);
        if self.block_len > 0 {
            let take = (64 - self.block_len).min(data.len());
            self.block[self.block_len..self.block_len + take].copy_from_slice(&data[..take]);
            self.block_len += take;
            data = &data[take..];
            if self.block_len == 64 {
                let blk = self.block;
                self.compress(&blk);
                self.block_len = 0;
            }
        }
        while data.len() >= 64 {
            let mut blk = [0u8; 64];
            blk.copy_from_slice(&data[..64]);
            self.compress(&blk);
            data = &data[64..];
        }
        if !data.is_empty() {
            self.block[..data.len()].copy_from_slice(data);
            self.block_len = data.len();
        }
    }

    fn finalize(mut self) -> [u8; 32] {
        let bit_len = self.total_len.wrapping_mul(8);
        self.block[self.block_len] = 0x80;
        self.block_len += 1;
        if self.block_len > 56 {
            for b in &mut self.block[self.block_len..64] {
                *b = 0;
            }
            let blk = self.block;
            self.compress(&blk);
            self.block_len = 0;
        }
        for b in &mut self.block[self.block_len..56] {
            *b = 0;
        }
        self.block[56..64].copy_from_slice(&bit_len.to_be_bytes());
        let blk = self.block;
        self.compress(&blk);

        let mut out = [0u8; 32];
        for (i, word) in self.state.iter().enumerate() {
            out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
        }
        out
    }

    fn compress(&mut self, block: &[u8; 64]) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                block[i * 4],
                block[i * 4 + 1],
                block[i * 4 + 2],
                block[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }

        let mut a = self.state[0];
        let mut b = self.state[1];
        let mut c = self.state[2];
        let mut d = self.state[3];
        let mut e = self.state[4];
        let mut f = self.state[5];
        let mut g = self.state[6];
        let mut h = self.state[7];

        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = h
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(SHA256_K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            h = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }

        self.state[0] = self.state[0].wrapping_add(a);
        self.state[1] = self.state[1].wrapping_add(b);
        self.state[2] = self.state[2].wrapping_add(c);
        self.state[3] = self.state[3].wrapping_add(d);
        self.state[4] = self.state[4].wrapping_add(e);
        self.state[5] = self.state[5].wrapping_add(f);
        self.state[6] = self.state[6].wrapping_add(g);
        self.state[7] = self.state[7].wrapping_add(h);
    }
}

fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

pub fn sha256_hex(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex_encode(&hasher.finalize())
}

struct Config {
    dir: PathBuf,
    json_out: bool,
    show_help: bool,
    skip_dirs: HashSet<String>,
    excludes: HashSet<String>,
}

#[derive(Debug, Clone)]
pub struct DigestReport {
    pub tree_digest: String,
    pub files: usize,
    pub bytes: u64,
    pub elapsed_ms: f64,
}

impl DigestReport {
    pub fn to_json(&self) -> Json {
        let mut map = BTreeMap::new();
        map.insert("treeDigest".to_string(), Json::Str(self.tree_digest.clone()));
        map.insert("files".to_string(), Json::Num(self.files as f64));
        map.insert("bytes".to_string(), Json::Num(self.bytes as f64));
        map.insert("elapsed_ms".to_string(), Json::Num(self.elapsed_ms));
        Json::Obj(map)
    }
}

fn print_usage() {
    eprintln!(
        "Usage: forma-core digest <dir> [--json] [--skip-dir <name>] [--exclude <rel>] [--no-default-exclude]"
    );
}

fn parse_args(args: &[String]) -> Result<Config, String> {
    let mut dir: Option<PathBuf> = None;
    let mut json_out = false;
    let mut show_help = false;
    let mut skip_dirs: HashSet<String> =
        DEFAULT_SKIP_DIRS.iter().map(|s| (*s).to_string()).collect();
    let mut excludes: HashSet<String> =
        DEFAULT_EXCLUDES.iter().map(|s| (*s).to_string()).collect();
    let mut no_default_exclude = false;

    let mut i = 0usize;
    while i < args.len() {
        let arg = args[i].as_str();
        match arg {
            "--json" => json_out = true,
            "-h" | "--help" => {
                show_help = true;
                return Ok(Config {
                    dir: dir.unwrap_or_else(|| PathBuf::from(".")),
                    json_out,
                    show_help,
                    skip_dirs,
                    excludes,
                });
            }
            "--no-default-exclude" => {
                no_default_exclude = true;
            }
            "--skip-dir" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "missing value for --skip-dir".to_string())?;
                if !val.is_empty() {
                    skip_dirs.insert(val.clone());
                }
            }
            "--exclude" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "missing value for --exclude".to_string())?;
                if !val.is_empty() {
                    excludes.insert(val.replace('\\', "/"));
                }
            }
            _ if arg.starts_with("--skip-dir=") => {
                let val = &arg["--skip-dir=".len()..];
                if !val.is_empty() {
                    skip_dirs.insert(val.to_string());
                }
            }
            _ if arg.starts_with("--exclude=") => {
                let val = &arg["--exclude=".len()..];
                if !val.is_empty() {
                    excludes.insert(val.replace('\\', "/"));
                }
            }
            _ if arg.starts_with('-') => {
                return Err(format!("unknown argument '{arg}'"));
            }
            positional => {
                if dir.is_some() {
                    return Err(format!("unexpected extra directory argument '{positional}'"));
                }
                dir = Some(PathBuf::from(positional));
            }
        }
        i += 1;
    }

    if no_default_exclude {
        for name in DEFAULT_EXCLUDES {
            excludes.remove(name);
        }
    }

    let dir = dir.ok_or_else(|| "missing target directory".to_string())?;
    Ok(Config {
        dir,
        json_out,
        show_help,
        skip_dirs,
        excludes,
    })
}

pub fn run(args: &[String]) -> i32 {
    let cfg = match parse_args(args) {
        Ok(c) => c,
        Err(msg) => {
            eprintln!("forma-core digest: {msg}");
            print_usage();
            return 2;
        }
    };
    if cfg.show_help {
        print_usage();
        return 0;
    }

    match compute_tree_digest(&cfg.dir, &cfg.skip_dirs, &cfg.excludes) {
        Ok(report) => {
            if cfg.json_out {
                println!("{}", report.to_json().to_json_string());
            } else {
                println!("{}", report.tree_digest);
            }
            0
        }
        Err(err) => {
            eprintln!("forma-core digest: {err}");
            1
        }
    }
}

fn cmp_utf16(a: &str, b: &str) -> std::cmp::Ordering {
    a.encode_utf16().cmp(b.encode_utf16())
}

fn scan_tree(
    dir: &Path,
    prefix: &str,
    skip_dirs: &HashSet<String>,
    out: &mut Vec<(String, PathBuf)>,
) -> Result<(), String> {
    let meta = fs::symlink_metadata(dir)
        .map_err(|e| format!("failed to stat '{}': {e}", dir.display()))?;
    if meta.file_type().is_symlink() {
        let label = if prefix.is_empty() { "." } else { prefix };
        return Err(format!("symlink not allowed in template: {label}"));
    }
    if !meta.is_dir() {
        return Ok(());
    }

    let mut entries: Vec<(String, PathBuf, bool)> = Vec::new();
    let rd = fs::read_dir(dir)
        .map_err(|e| format!("failed to read directory '{}': {e}", dir.display()))?;
    for item in rd {
        let entry = item.map_err(|e| format!("failed to read entry in '{}': {e}", dir.display()))?;
        let name = entry
            .file_name()
            .into_string()
            .map_err(|_| format!("non-UTF-8 file name in '{}'", dir.display()))?;
        if skip_dirs.contains(&name) {
            continue;
        }
        let ft = entry
            .file_type()
            .map_err(|e| format!("failed to stat '{name}': {e}"))?;
        if ft.is_symlink() {
            let rel = if prefix.is_empty() {
                name
            } else {
                format!("{prefix}/{name}")
            };
            return Err(format!("symlink not allowed in template: {rel}"));
        }
        if !ft.is_dir() && !ft.is_file() {
            continue;
        }
        entries.push((name, entry.path(), ft.is_dir()));
    }
    entries.sort_by(|a, b| cmp_utf16(&a.0, &b.0));

    for (name, full, is_dir) in entries {
        let rel = if prefix.is_empty() {
            name.clone()
        } else {
            format!("{prefix}/{name}")
        };
        if is_dir {
            scan_tree(&full, &rel, skip_dirs, out)?;
        } else {
            out.push((rel, full));
        }
    }
    Ok(())
}

/// Normalize CRLF to LF for valid UTF-8 non-binary buffers, matching template-cli.cjs.
pub fn normalize_digest_bytes(buf: Vec<u8>) -> Vec<u8> {
    let mut has_crlf = false;
    let mut prev = 0u8;
    for &b in &buf {
        if b == 0 {
            return buf;
        }
        if prev == b'\r' && b == b'\n' {
            has_crlf = true;
        }
        prev = b;
    }
    if !has_crlf {
        return buf;
    }
    if std::str::from_utf8(&buf).is_err() {
        return buf;
    }
    let mut out = Vec::with_capacity(buf.len());
    let mut i = 0usize;
    while i < buf.len() {
        if buf[i] == b'\r' && i + 1 < buf.len() && buf[i + 1] == b'\n' {
            out.push(b'\n');
            i += 2;
        } else {
            out.push(buf[i]);
            i += 1;
        }
    }
    out
}

pub fn compute_tree_digest(
    dir: &Path,
    skip_dirs: &HashSet<String>,
    excludes: &HashSet<String>,
) -> Result<DigestReport, String> {
    let start = Instant::now();
    if !dir.exists() {
        return Err(format!("directory not found: '{}'", dir.display()));
    }
    let root_meta = fs::symlink_metadata(dir)
        .map_err(|e| format!("failed to stat '{}': {e}", dir.display()))?;
    if root_meta.file_type().is_symlink() {
        return Err("symlink not allowed in template: .".to_string());
    }
    if !root_meta.is_dir() {
        return Err(format!("not a directory: '{}'", dir.display()));
    }

    let mut files: Vec<(String, PathBuf)> = Vec::new();
    scan_tree(dir, "", skip_dirs, &mut files)?;
    files.retain(|(rel, _)| !excludes.contains(rel));
    files.sort_by(|a, b| cmp_utf16(&a.0, &b.0));

    let normalized: Vec<Result<Vec<u8>, String>> = if files.is_empty() {
        Vec::new()
    } else {
        let max_workers = thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(1)
            .clamp(1, 12);
        let thread_count = max_workers.min(files.len() / 16).max(1);
        if thread_count <= 1 || files.len() < 8 {
            files
                .iter()
                .map(|(rel, path)| {
                    fs::read(path)
                        .map(normalize_digest_bytes)
                        .map_err(|e| format!("failed to read '{rel}': {e}"))
                })
                .collect()
        } else {
            let chunk_size = files.len().div_ceil(thread_count);
            thread::scope(|scope| {
                let mut handles = Vec::with_capacity(thread_count);
                for chunk in files.chunks(chunk_size) {
                    handles.push(scope.spawn(move || {
                        let mut part = Vec::with_capacity(chunk.len());
                        for (rel, path) in chunk {
                            part.push(
                                fs::read(path)
                                    .map(normalize_digest_bytes)
                                    .map_err(|e| format!("failed to read '{rel}': {e}")),
                            );
                        }
                        part
                    }));
                }
                let mut all = Vec::with_capacity(files.len());
                for h in handles {
                    match h.join() {
                        Ok(part) => all.extend(part),
                        Err(_) => {
                            all.push(Err("worker thread panicked during digest scan".to_string()));
                        }
                    }
                }
                all
            })
        }
    };

    let mut hasher = Sha256::new();
    let mut total_bytes = 0u64;
    for ((rel, _), norm_res) in files.iter().zip(normalized) {
        let norm = norm_res?;
        total_bytes = total_bytes.wrapping_add(norm.len() as u64);
        hasher.update(b"file:");
        hasher.update(rel.as_bytes());
        hasher.update(b"\n");
        hasher.update(&norm);
        hasher.update(b"\n");
    }
    let hex = hex_encode(&hasher.finalize());
    let elapsed_ms = ((start.elapsed().as_nanos() as f64) / 10_000.0).round() / 100.0;

    Ok(DigestReport {
        tree_digest: format!("sha256:{hex}"),
        files: files.len(),
        bytes: total_bytes,
        elapsed_ms,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static TEMP_SEQ: AtomicU64 = AtomicU64::new(0);

    struct TempDir {
        root: PathBuf,
    }

    impl TempDir {
        fn new(tag: &str) -> Self {
            let seq = TEMP_SEQ.fetch_add(1, Ordering::Relaxed);
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let pid = std::process::id();
            let root = std::env::temp_dir().join(format!("forma-digest-test-{tag}-{pid}-{nanos}-{seq}"));
            fs::create_dir_all(&root).unwrap();
            Self { root }
        }

        fn write(&self, rel: &str, bytes: &[u8]) {
            let full = self.root.join(rel);
            if let Some(parent) = full.parent() {
                fs::create_dir_all(parent).unwrap();
            }
            fs::write(full, bytes).unwrap();
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.root);
        }
    }

    #[test]
    fn sha256_fips_vectors() {
        assert_eq!(
            sha256_hex(b""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        assert_eq!(
            sha256_hex(b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
            "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
        );
        let million_a = vec![b'a'; 1_000_000];
        assert_eq!(
            sha256_hex(&million_a),
            "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0"
        );
    }

    #[test]
    fn crlf_and_lf_produce_identical_digest() {
        let a = TempDir::new("crlf");
        let b = TempDir::new("lf");
        let skip: HashSet<String> = DEFAULT_SKIP_DIRS.iter().map(|s| (*s).to_string()).collect();
        let excl: HashSet<String> = DEFAULT_EXCLUDES.iter().map(|s| (*s).to_string()).collect();

        a.write("template.json", b"{\"version\":\"1.0.0\"}\r\n");
        a.write("a.txt", b"hello\r\nworld\r\n");
        a.write("sub/b.md", b"# title\r\nline\r\n");
        a.write("node_modules/ignored.js", b"ignored");
        a.write("bin.dat", &[0u8, 13u8, 10u8, 255u8]);

        b.write("template.json", b"{\"version\":\"9.9.9\"}\n");
        b.write("a.txt", b"hello\nworld\n");
        b.write("sub/b.md", b"# title\nline\n");
        b.write("bin.dat", &[0u8, 13u8, 10u8, 255u8]);

        let ra = compute_tree_digest(&a.root, &skip, &excl).unwrap();
        let rb = compute_tree_digest(&b.root, &skip, &excl).unwrap();
        assert_eq!(ra.files, 3);
        assert_eq!(rb.files, 3);
        assert_eq!(ra.tree_digest, rb.tree_digest);

        let root_str = a.root.to_str().unwrap().to_string();
        assert_eq!(run(&[root_str, "--json".to_string()]), 0);
    }

    #[test]
    fn invalid_utf8_preserved_verbatim() {
        let raw = vec![0xffu8, b'\r', b'\n', 0xfeu8];
        let norm = normalize_digest_bytes(raw.clone());
        assert_eq!(norm, raw);
    }

    #[test]
    fn cli_error_cases() {
        assert_eq!(run(&[]), 2);
        assert_eq!(run(&["--unknown".to_string()]), 2);
        assert_eq!(run(&["--help".to_string()]), 0);
        let missing = std::env::temp_dir().join("forma-digest-does-not-exist-xyz");
        assert_eq!(run(&[missing.to_str().unwrap().to_string()]), 1);
    }
}
