// Secret scanner (prohibition 15), clean-zone scanner (prohibition 16),
// ASCII code guard (prohibition 19), and fail-closed scrubber (prohibition 17).
// Pure Rust std + crate::json, strictly ASCII, zero project traces.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::{self, Read};
use std::path::Path;

use crate::json::Json;

const MAX_SCAN_BYTES: usize = 16 * 1024 * 1024;
const MIN_ENV_SECRET_LEN: usize = 4;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SecretFinding {
    pub kind: String,
    pub line: usize,
    pub masked_preview: String,
}

impl SecretFinding {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert("kind".to_string(), Json::Str(self.kind.clone()));
        m.insert("line".to_string(), Json::Num(self.line as f64));
        m.insert(
            "masked_preview".to_string(),
            Json::Str(self.masked_preview.clone()),
        );
        Json::Obj(m)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CleanZoneFinding {
    pub kind: String,
    pub line: usize,
    pub preview: String,
}

impl CleanZoneFinding {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert("kind".to_string(), Json::Str(self.kind.clone()));
        m.insert("line".to_string(), Json::Num(self.line as f64));
        m.insert("preview".to_string(), Json::Str(self.preview.clone()));
        Json::Obj(m)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScrubResult {
    pub scrubbed: String,
    pub replacements: usize,
    pub residue_clean: bool,
    pub residue_reasons: Vec<&'static str>,
}

impl ScrubResult {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert(
            "scrubbed".to_string(),
            if self.residue_clean {
                Json::Str(self.scrubbed.clone())
            } else {
                Json::Null
            },
        );
        m.insert(
            "replacements".to_string(),
            Json::Num(self.replacements as f64),
        );
        m.insert("residue_clean".to_string(), Json::Bool(self.residue_clean));
        m.insert(
            "residue_reasons".to_string(),
            Json::Arr(
                self.residue_reasons
                    .iter()
                    .map(|r| Json::Str((*r).to_string()))
                    .collect(),
            ),
        );
        Json::Obj(m)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Mode {
    Secrets,
    CleanZone,
    Scrub,
    All,
}

impl Mode {
    fn as_str(self) -> &'static str {
        match self {
            Mode::Secrets => "secrets",
            Mode::CleanZone => "clean-zone",
            Mode::Scrub => "scrub",
            Mode::All => "all",
        }
    }

    fn parse(s: &str) -> Option<Self> {
        match s {
            "secrets" => Some(Mode::Secrets),
            "clean-zone" => Some(Mode::CleanZone),
            "scrub" => Some(Mode::Scrub),
            "all" => Some(Mode::All),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Format {
    Default,
    Plumb,
}

struct CliArgs {
    file: Option<String>,
    stdin: bool,
    root: Option<String>,
    site: Vec<String>,
    mode: Mode,
    format: Format,
    help: bool,
}

fn print_usage() {
    eprintln!(
        "Usage:\n\
         \x20 forma-core scrub [--file <path> | --stdin] [--root <dir>] [--site <host[,host]>] [--mode <secrets|clean-zone|scrub|all>] [--format <default|plumb>]"
    );
}

fn parse_args(args: &[String]) -> Result<CliArgs, String> {
    let mut parsed = CliArgs {
        file: None,
        stdin: false,
        root: None,
        site: Vec::new(),
        mode: Mode::All,
        format: Format::Default,
        help: false,
    };
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--help" | "-h" => {
                parsed.help = true;
                return Ok(parsed);
            }
            "--stdin" => {
                parsed.stdin = true;
            }
            "--file" => {
                i += 1;
                if i >= args.len() || args[i].is_empty() {
                    return Err("missing path after --file".to_string());
                }
                parsed.file = Some(args[i].clone());
            }
            "--root" => {
                i += 1;
                if i >= args.len() || args[i].is_empty() {
                    return Err("missing directory after --root".to_string());
                }
                parsed.root = Some(args[i].clone());
            }
            "--site" => {
                i += 1;
                if i >= args.len() {
                    return Err("missing host(s) after --site".to_string());
                }
                for part in args[i].split(',') {
                    let host = part.trim().to_ascii_lowercase();
                    if !host.is_empty() {
                        parsed.site.push(host);
                    }
                }
            }
            "--mode" => {
                i += 1;
                if i >= args.len() {
                    return Err("missing value after --mode".to_string());
                }
                parsed.mode = Mode::parse(&args[i])
                    .ok_or_else(|| format!("invalid mode '{}'", args[i]))?;
            }
            "--format" => {
                i += 1;
                if i >= args.len() {
                    return Err("missing value after --format".to_string());
                }
                parsed.format = match args[i].as_str() {
                    "default" => Format::Default,
                    "plumb" => Format::Plumb,
                    other => return Err(format!("invalid format '{other}'")),
                };
            }
            other => {
                return Err(format!("unknown argument '{other}'"));
            }
        }
        i += 1;
    }
    if parsed.file.is_some() && parsed.stdin {
        return Err("cannot combine --file and --stdin".to_string());
    }
    if parsed.file.is_none() && !parsed.stdin {
        return Err("specify either --file <path> or --stdin".to_string());
    }
    Ok(parsed)
}

fn normalize_slashes(path: &str) -> String {
    let s = path.replace('\\', "/");
    if let Some(rest) = s.strip_prefix("./") {
        rest.to_string()
    } else {
        s
    }
}

fn relative_path_str(file: &str, root: Option<&str>) -> String {
    let norm_file = normalize_slashes(file);
    let Some(root_str) = root else {
        return norm_file;
    };
    let abs_file = fs::canonicalize(file)
        .map(|p| normalize_slashes(&p.to_string_lossy()))
        .unwrap_or_else(|_| norm_file.clone());
    let abs_root = fs::canonicalize(root_str)
        .map(|p| normalize_slashes(&p.to_string_lossy()))
        .unwrap_or_else(|_| normalize_slashes(root_str));
    let root_trim = abs_root.trim_end_matches('/');
    if cfg!(windows) {
        let lower_file = abs_file.to_ascii_lowercase();
        let lower_root = root_trim.to_ascii_lowercase();
        if let Some(rest) = lower_file.strip_prefix(&lower_root) {
            if let Some(after_slash) = rest.strip_prefix('/') {
                let start = abs_file.len() - after_slash.len();
                return abs_file[start..].to_string();
            }
        }
    } else if let Some(rest) = abs_file.strip_prefix(root_trim) {
        if let Some(after_slash) = rest.strip_prefix('/') {
            return after_slash.to_string();
        }
    }
    norm_file
}

pub fn is_allowed_credential_path(rel_path: &str) -> bool {
    let rel = normalize_slashes(rel_path);
    rel == ".env" || rel == "VARS/credentials.md" || rel == "project/VARS/credentials.md"
}

fn is_trivial_env_value(val: &str) -> bool {
    matches!(
        val.to_ascii_lowercase().as_str(),
        "true" | "false" | "null" | "none" | "yes" | "no" | "on" | "off"
    )
}

fn filter_known_secrets(raw: &[String]) -> Vec<String> {
    let mut set = BTreeSet::new();
    for item in raw {
        let trimmed = strip_surrounding_quotes(item.trim());
        if trimmed.len() >= MIN_ENV_SECRET_LEN && !is_trivial_env_value(trimmed) {
            set.insert(trimmed.to_string());
        }
    }
    let mut list: Vec<String> = set.into_iter().collect();
    list.sort_by(|a, b| b.len().cmp(&a.len()).then_with(|| a.cmp(b)));
    list
}

fn strip_surrounding_quotes(s: &str) -> &str {
    let bytes = s.as_bytes();
    if bytes.len() >= 2 {
        let first = bytes[0];
        let last = bytes[bytes.len() - 1];
        if (first == b'"' && last == b'"')
            || (first == b'\'' && last == b'\'')
            || (first == b'`' && last == b'`')
        {
            return &s[1..s.len() - 1];
        }
    }
    s
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PlumbSecrets {
    pub secrets: Vec<(String, String)>,
    pub site_hosts: BTreeSet<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PlumbScrubResult {
    pub text: Option<String>,
    pub counts: BTreeMap<String, usize>,
    pub residue: Vec<&'static str>,
}

impl PlumbScrubResult {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert(
            "text".to_string(),
            match &self.text {
                Some(s) => Json::Str(s.clone()),
                None => Json::Null,
            },
        );
        let mut counts_obj = BTreeMap::new();
        for (k, v) in &self.counts {
            counts_obj.insert(k.clone(), Json::Num(*v as f64));
        }
        m.insert("counts".to_string(), Json::Obj(counts_obj));
        m.insert(
            "residue".to_string(),
            Json::Arr(
                self.residue
                    .iter()
                    .map(|r| Json::Str((*r).to_string()))
                    .collect(),
            ),
        );
        Json::Obj(m)
    }
}

fn trim_plumb_quotes(s: &str) -> &str {
    let mut t = s.trim();
    if let Some(&first) = t.as_bytes().first() {
        if matches!(first, b'"' | b'\'' | b'`') {
            t = &t[1..];
        }
    }
    if let Some(&last) = t.as_bytes().last() {
        if matches!(last, b'"' | b'\'' | b'`') {
            t = &t[..t.len() - 1];
        }
    }
    t
}

fn add_named_secret(map: &mut BTreeMap<String, String>, name: &str, raw_value: &str) {
    let val = trim_plumb_quotes(raw_value);
    if val.len() < MIN_ENV_SECRET_LEN || is_trivial_env_value(val) {
        return;
    }
    map.entry(val.to_string())
        .or_insert_with(|| name.to_string());
}

fn host_of(url: &str) -> Option<String> {
    if !starts_with_url_scheme(url.as_bytes()) {
        return None;
    }
    extract_url_host(url).map(|h| h.to_ascii_lowercase())
}

fn is_vars_key_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'_' | b'.' | b'-')
}

fn parse_vars_kv_line(line: &str) -> Option<(&str, &str)> {
    let mut s = line.trim();
    if s.starts_with('-') || s.starts_with('*') {
        s = s[1..].trim_start();
    }
    if s.starts_with('`') {
        s = &s[1..];
    }
    let bytes = s.as_bytes();
    let mut k_end = 0;
    while k_end < bytes.len() && is_vars_key_char(bytes[k_end]) {
        k_end += 1;
    }
    if k_end == 0 {
        return None;
    }
    let key = &s[..k_end];
    let mut rest = &s[k_end..];
    if rest.starts_with('`') {
        rest = &rest[1..];
    }
    rest = rest.trim_start_matches([' ', '\t']);
    let first = *rest.as_bytes().first()?;
    if first != b':' && first != b'=' {
        return None;
    }
    let val = rest[1..].trim();
    if val.is_empty() {
        return None;
    }
    if first == b':'
        && (key.eq_ignore_ascii_case("http") || key.eq_ignore_ascii_case("https"))
        && val.starts_with("//")
    {
        return None;
    }
    Some((key, val))
}

fn parse_vars_table_line(line: &str) -> Option<(&str, &str)> {
    let s = line.trim();
    let after_first = s.strip_prefix('|')?;
    let second_pipe = after_first.find('|')?;
    let mut cell1 = after_first[..second_pipe].trim();
    cell1 = cell1.strip_prefix('`').unwrap_or(cell1);
    cell1 = cell1.strip_suffix('`').unwrap_or(cell1);
    while cell1.starts_with('[') && cell1.ends_with(']') && cell1.len() >= 2 {
        cell1 = &cell1[1..cell1.len() - 1];
    }
    let key = cell1.trim();
    if key.is_empty() || !key.as_bytes().iter().all(|&b| is_vars_key_char(b)) {
        return None;
    }
    let mut val = after_first[second_pipe + 1..].trim();
    if let Some(stripped) = val.strip_suffix('|') {
        val = stripped.trim();
    }
    if val.is_empty() {
        return None;
    }
    Some((key, val))
}

fn collect_vars_md_files(dir: &Path, out: &mut Vec<std::path::PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut paths: Vec<std::path::PathBuf> = entries
        .filter_map(|e| e.ok().map(|entry| entry.path()))
        .collect();
    paths.sort();
    for path in paths {
        if path.is_dir() {
            collect_vars_md_files(&path, out);
        } else if path
            .extension()
            .and_then(|e| e.to_str())
            .is_some_and(|e| e.eq_ignore_ascii_case("md"))
        {
            out.push(path);
        }
    }
}

pub fn load_plumb_secrets(root: &Path, extra_sites: &[String]) -> PlumbSecrets {
    let mut map: BTreeMap<String, String> = BTreeMap::new();
    let mut site_hosts: BTreeSet<String> = BTreeSet::new();
    for host in extra_sites {
        let h = host.trim().to_ascii_lowercase();
        if !h.is_empty() {
            site_hosts.insert(h);
        }
    }

    let env_path = root.join(".env");
    if let Ok(content) = fs::read_to_string(env_path) {
        for line in content.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            let body = trimmed
                .strip_prefix("export")
                .filter(|rest| rest.starts_with(' ') || rest.starts_with('\t'))
                .map(str::trim_start)
                .unwrap_or(trimmed);
            let Some(eq_idx) = body.find('=') else {
                continue;
            };
            let key = body[..eq_idx].trim();
            if key.is_empty() || !is_env_key(key.as_bytes()) {
                continue;
            }
            let raw_val = body[eq_idx + 1..].trim();
            add_named_secret(&mut map, key, raw_val);
            if let Some(h) = host_of(trim_plumb_quotes(raw_val)) {
                site_hosts.insert(h);
            }
        }
    }

    let mut vars_files = Vec::new();
    collect_vars_md_files(&root.join("VARS"), &mut vars_files);
    collect_vars_md_files(&root.join("project").join("VARS"), &mut vars_files);
    for file_path in vars_files {
        let Ok(content) = fs::read_to_string(&file_path) else {
            continue;
        };
        let base = file_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("vars");
        for line in content.lines() {
            let parsed = parse_vars_kv_line(line).or_else(|| parse_vars_table_line(line));
            let Some((key, raw_val)) = parsed else {
                continue;
            };
            if raw_val.bytes().all(|b| matches!(b, b'-' | b':' | b' ')) {
                continue;
            }
            let full_name = format!("{base}.{key}");
            add_named_secret(&mut map, &full_name, raw_val);
            if let Some(h) = host_of(trim_plumb_quotes(raw_val)) {
                site_hosts.insert(h);
            }
        }
    }

    let mut secrets: Vec<(String, String)> = map.into_iter().collect();
    secrets.sort_by(|a, b| b.0.len().cmp(&a.0.len()).then_with(|| a.0.cmp(&b.0)));
    PlumbSecrets {
        secrets,
        site_hosts,
    }
}

pub fn load_known_secrets(root: &Path) -> Vec<String> {
    load_plumb_secrets(root, &[])
        .secrets
        .into_iter()
        .map(|(val, _)| val)
        .collect()
}

fn is_env_key(bytes: &[u8]) -> bool {
    let Some(&first) = bytes.first() else {
        return false;
    };
    if !(first.is_ascii_alphabetic() || first == b'_') {
        return false;
    }
    bytes
        .iter()
        .all(|&b| b.is_ascii_alphanumeric() || b == b'_')
}

#[inline]
fn is_word_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

#[inline]
fn is_token_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_' || b == b'-'
}

#[inline]
fn is_b64url_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_' || b == b'-'
}

#[inline]
fn is_left_boundary(bytes: &[u8], pos: usize) -> bool {
    pos == 0 || !is_word_byte(bytes[pos - 1])
}

#[inline]
fn is_right_boundary(bytes: &[u8], end: usize) -> bool {
    end >= bytes.len() || !is_word_byte(bytes[end])
}

fn line_of(bytes: &[u8], pos: usize) -> usize {
    let limit = pos.min(bytes.len());
    bytes[..limit].iter().filter(|&&b| b == b'\n').count() + 1
}

fn bits_per_char(s: &str) -> f64 {
    if s.is_empty() {
        return 0.0;
    }
    let mut counts = [0usize; 256];
    let bytes = s.as_bytes();
    for &b in bytes {
        counts[b as usize] += 1;
    }
    let len = bytes.len() as f64;
    let mut bits = 0.0;
    for &c in &counts {
        if c > 0 {
            let p = c as f64 / len;
            bits -= p * p.log2();
        }
    }
    bits
}

fn char_classes(s: &str) -> usize {
    let mut lower = false;
    let mut upper = false;
    let mut digit = false;
    let mut other = false;
    for b in s.bytes() {
        if b.is_ascii_lowercase() {
            lower = true;
        } else if b.is_ascii_uppercase() {
            upper = true;
        } else if b.is_ascii_digit() {
            digit = true;
        } else {
            other = true;
        }
    }
    (lower as usize) + (upper as usize) + (digit as usize) + (other as usize)
}

fn has_digit(bytes: &[u8]) -> bool {
    bytes.iter().any(|b| b.is_ascii_digit())
}

fn has_alpha(bytes: &[u8]) -> bool {
    bytes.iter().any(|b| b.is_ascii_alphabetic())
}

fn has_upper(bytes: &[u8]) -> bool {
    bytes.iter().any(|b| b.is_ascii_uppercase())
}

fn has_lower(bytes: &[u8]) -> bool {
    bytes.iter().any(|b| b.is_ascii_lowercase())
}

fn is_hex_bytes(bytes: &[u8]) -> bool {
    !bytes.is_empty() && bytes.iter().all(|b| b.is_ascii_hexdigit())
}

fn is_repeated_mask_chars(s: &str) -> bool {
    if s.is_empty() {
        return true;
    }
    let lower = s.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    if bytes
        .iter()
        .all(|&b| matches!(b, b'x' | b'*' | b'.' | b'#' | b'-' | b'_'))
    {
        return true;
    }
    let first = bytes[0];
    bytes.iter().all(|&b| b == first)
}

fn contains_placeholder_marker(lower: &str) -> bool {
    const MARKERS: &[&str] = &[
        "your_key",
        "your-key",
        "yourkey",
        "your_api",
        "your-api",
        "your_token",
        "your-token",
        "your_secret",
        "your-secret",
        "your_pass",
        "your-pass",
        "your_open",
        "your-open",
        "your_github",
        "your-github",
        "your_google",
        "your-google",
        "sk-your",
        "placeholder",
        "changeme",
        "change_me",
        "change-me",
        "insert_here",
        "insert-here",
        "insert_key",
        "insert-key",
        "replace_me",
        "replace-me",
        "replace_with",
        "replace-with",
        "example_key",
        "example-key",
        "example_token",
        "example-token",
        "dummy",
        "fixme",
        "redacted",
        "sample_key",
        "sample-key",
        "fake_key",
        "fake-key",
        "mock_key",
        "mock-key",
        "demo_key",
        "demo-key",
        "test_key",
        "test-key",
        "test_token",
        "test-token",
        "test_secret",
        "test-secret",
        "test1234",
        "not_a_secret",
        "not-a-secret",
    ];
    MARKERS.iter().any(|m| lower.contains(m))
}

fn is_all_caps_identifier(s: &str) -> bool {
    let bytes = s.as_bytes();
    if bytes.is_empty() || !bytes[0].is_ascii_uppercase() {
        return false;
    }
    bytes
        .iter()
        .all(|&b| b.is_ascii_uppercase() || b.is_ascii_digit() || b == b'_')
}

fn is_placeholder_or_ref(raw: &str) -> bool {
    let s = raw.trim();
    if s.is_empty() {
        return true;
    }
    if (s.starts_with("${") && s.ends_with('}'))
        || (s.starts_with("$(") && s.ends_with(')'))
        || (s.starts_with("[[") && s.ends_with("]]"))
        || (s.starts_with('[') && s.ends_with(']') && is_known_placeholder_tag(s))
        || (s.starts_with('<') && s.ends_with('>'))
    {
        return true;
    }
    if let Some(rest) = s.strip_prefix('$') {
        if !rest.is_empty() && is_env_key(rest.as_bytes()) {
            return true;
        }
    }
    if is_all_caps_identifier(s) || is_repeated_mask_chars(s) {
        return true;
    }
    let lower = s.to_ascii_lowercase();
    if matches!(
        lower.as_str(),
        "none" | "null" | "undefined" | "true" | "false" | "n/a" | "todo" | "fixme"
    ) {
        return true;
    }
    if lower.starts_with("your_")
        || lower.starts_with("your-")
        || lower.starts_with("your ")
        || lower.starts_with("insert_")
        || lower.starts_with("insert-")
        || lower.starts_with("insert ")
        || lower.starts_with("example_")
        || lower.starts_with("example-")
        || lower.starts_with("test_")
        || lower.starts_with("test-")
        || lower.starts_with("process.env")
        || lower.starts_with("os.environ")
        || lower.starts_with("env::var")
        || lower.starts_with("std::env")
        || lower.starts_with("getenv")
    {
        return true;
    }
    contains_placeholder_marker(&lower)
}

fn is_known_placeholder_tag(s: &str) -> bool {
    matches!(
        s,
        "[REDACTED]" | "[email]" | "[site]" | "[url]" | "[token]" | "[ip]" | "[phone]" | "[path]"
    )
}

fn body_looks_secret(body: &str) -> bool {
    let bytes = body.as_bytes();
    if is_repeated_mask_chars(body) {
        return false;
    }
    let lower = body.to_ascii_lowercase();
    if contains_placeholder_marker(&lower) || lower.starts_with("your") {
        return false;
    }
    (has_digit(bytes) || (has_upper(bytes) && has_lower(bytes))) && bits_per_char(body) >= 2.5
}

fn is_unquoted_code_expr(s: &str) -> bool {
    let lower = s.to_ascii_lowercase();
    lower.starts_with("std::")
        || lower.starts_with("crate::")
        || lower.starts_with("super::")
        || lower.starts_with("self.")
        || lower.starts_with("this.")
        || lower.starts_with("process.env")
        || lower.starts_with("os.environ")
        || lower.starts_with("env::")
        || (s.contains("::") && s.contains('('))
}

fn assignment_value_looks_secret(value: &str, quoted: bool) -> bool {
    if value.len() < 8 || is_placeholder_or_ref(value) {
        return false;
    }
    if !quoted && is_unquoted_code_expr(value) {
        return false;
    }
    if starts_with_url_scheme(value.as_bytes()) && find_url_credentials(value).is_none() {
        return false;
    }
    let bytes = value.as_bytes();
    let classes = char_classes(value);
    let entropy = bits_per_char(value);
    if classes >= 3 && entropy >= 2.8 {
        return true;
    }
    if classes == 2 && has_digit(bytes) && has_alpha(bytes) && value.len() >= 12 && entropy >= 3.0 {
        return true;
    }
    value.len() >= 24 && is_hex_bytes(bytes) && entropy >= 2.5
}

fn mask_with_prefix(public_prefix: &str, raw_len: usize) -> String {
    if raw_len <= 8 {
        "***".to_string()
    } else {
        format!("{public_prefix}***[{raw_len}]")
    }
}

fn spans_overlap(spans: &[(usize, usize)], start: usize, end: usize) -> bool {
    spans.iter().any(|&(s, e)| start < e && end > s)
}

fn push_secret_span(
    findings: &mut Vec<SecretFinding>,
    spans: &mut Vec<(usize, usize)>,
    bytes: &[u8],
    start: usize,
    end: usize,
    kind: &str,
    masked_preview: String,
) {
    if spans_overlap(spans, start, end) {
        return;
    }
    spans.push((start, end));
    findings.push(SecretFinding {
        kind: kind.to_string(),
        line: line_of(bytes, start),
        masked_preview,
    });
}

fn find_pem_private_key(bytes: &[u8], start: usize) -> Option<(usize, usize)> {
    const BEGIN: &[u8] = b"-----BEGIN ";
    const NEEDLE: &[u8] = b"PRIVATE KEY";
    const CLOSE: &[u8] = b"-----";
    if !bytes[start..].starts_with(BEGIN) {
        return None;
    }
    let label_start = start + BEGIN.len();
    let rest = &bytes[label_start..];
    let rel_close = rest.windows(CLOSE.len()).position(|w| w == CLOSE)?;
    if rel_close > 64 {
        return None;
    }
    let label = &rest[..rel_close];
    if !label
        .iter()
        .all(|&b| b.is_ascii_uppercase() || b.is_ascii_digit() || b == b' ')
    {
        return None;
    }
    let label_str = std::str::from_utf8(label).ok()?;
    let trimmed = label_str.trim();
    let ends_ok = trimmed.ends_with("PRIVATE KEY") || trimmed.ends_with("PRIVATE KEY BLOCK");
    if !ends_ok || !label.windows(NEEDLE.len()).any(|w| w == NEEDLE) {
        return None;
    }
    let header_end = label_start + rel_close + CLOSE.len();
    // Extend through matching END marker when present in the text.
    let end_marker = format!("-----END {trimmed}-----");
    let full_end = if let Some(rel_end) = bytes[header_end..]
        .windows(end_marker.len())
        .position(|w| w == end_marker.as_bytes())
    {
        header_end + rel_end + end_marker.len()
    } else {
        header_end
    };
    Some((start, full_end))
}

fn match_prefixed_token(
    bytes: &[u8],
    start: usize,
    prefix: &[u8],
    min_body: usize,
    allow_dash: bool,
    allow_underscore: bool,
) -> Option<usize> {
    if !is_left_boundary(bytes, start) || !bytes[start..].starts_with(prefix) {
        return None;
    }
    let mut pos = start + prefix.len();
    while pos < bytes.len() {
        let b = bytes[pos];
        let ok = b.is_ascii_alphanumeric()
            || (allow_underscore && b == b'_')
            || (allow_dash && b == b'-');
        if !ok {
            break;
        }
        pos += 1;
    }
    let body_len = pos - (start + prefix.len());
    if body_len < min_body {
        return None;
    }
    let body = std::str::from_utf8(&bytes[start + prefix.len()..pos]).ok()?;
    if !body_looks_secret(body) {
        return None;
    }
    Some(pos)
}

fn match_aws_key(bytes: &[u8], start: usize) -> Option<usize> {
    if !is_left_boundary(bytes, start) {
        return None;
    }
    let slice = bytes.get(start..start + 20)?;
    if !(slice.starts_with(b"AKIA") || slice.starts_with(b"ASIA")) {
        return None;
    }
    if !slice[4..]
        .iter()
        .all(|&b| b.is_ascii_uppercase() || b.is_ascii_digit())
    {
        return None;
    }
    if !is_right_boundary(bytes, start + 20) {
        return None;
    }
    Some(start + 20)
}

fn match_jwt(bytes: &[u8], start: usize) -> Option<usize> {
    if !is_left_boundary(bytes, start) || !bytes[start..].starts_with(b"eyJ") {
        return None;
    }
    let mut pos = start + 3;
    while pos < bytes.len() && is_b64url_byte(bytes[pos]) {
        pos += 1;
    }
    let p1_len = pos - start;
    if p1_len < 11 || pos >= bytes.len() || bytes[pos] != b'.' {
        return None;
    }
    pos += 1;
    if !bytes[pos..].starts_with(b"eyJ") {
        return None;
    }
    let p2_start = pos;
    pos += 3;
    while pos < bytes.len() && is_b64url_byte(bytes[pos]) {
        pos += 1;
    }
    if pos - p2_start < 11 {
        return None;
    }
    if pos < bytes.len() && bytes[pos] == b'.' {
        let sig_start = pos + 1;
        let mut sig_end = sig_start;
        while sig_end < bytes.len() && is_b64url_byte(bytes[sig_end]) {
            sig_end += 1;
        }
        if sig_end > sig_start {
            pos = sig_end;
        }
    }
    if !is_right_boundary(bytes, pos) {
        return None;
    }
    Some(pos)
}

fn match_bearer_token(bytes: &[u8], start: usize) -> Option<(usize, usize)> {
    const PREFIX: &[u8] = b"bearer";
    if !is_left_boundary(bytes, start) || start + PREFIX.len() >= bytes.len() {
        return None;
    }
    if !bytes[start..start + PREFIX.len()].eq_ignore_ascii_case(PREFIX) {
        return None;
    }
    let mut pos = start + PREFIX.len();
    let ws_start = pos;
    while pos < bytes.len() && (bytes[pos] == b' ' || bytes[pos] == b'\t') {
        pos += 1;
    }
    if pos == ws_start {
        return None;
    }
    let tok_start = pos;
    while pos < bytes.len() {
        let b = bytes[pos];
        if b.is_ascii_alphanumeric()
            || matches!(b, b'.' | b'_' | b'+' | b'/' | b'=' | b'-')
        {
            pos += 1;
        } else {
            break;
        }
    }
    let tok_len = pos - tok_start;
    if tok_len < 16 {
        return None;
    }
    let tok = std::str::from_utf8(&bytes[tok_start..pos]).ok()?;
    if is_placeholder_or_ref(tok) || !body_looks_secret(tok) {
        return None;
    }
    Some((tok_start, pos))
}

fn match_telegram_bot_token(bytes: &[u8], start: usize) -> Option<usize> {
    if !bytes[start].is_ascii_digit() {
        return None;
    }
    if start > 0 {
        let prev = bytes[start - 1];
        if prev.is_ascii_digit() {
            return None;
        }
        if prev.is_ascii_alphabetic() || prev == b'_' {
            // Allow Telegram URL / text form: bot<id>:<token>.
            let has_bot_prefix = start >= 3
                && bytes[start - 3..start].eq_ignore_ascii_case(b"bot")
                && is_left_boundary(bytes, start - 3);
            if !has_bot_prefix {
                return None;
            }
        }
    }
    let mut pos = start;
    while pos < bytes.len() && bytes[pos].is_ascii_digit() {
        pos += 1;
    }
    let id_len = pos - start;
    if !(7..=12).contains(&id_len) || pos >= bytes.len() || bytes[pos] != b':' {
        return None;
    }
    let secret_start = pos + 1;
    let mut secret_end = secret_start;
    while secret_end < bytes.len() && is_token_byte(bytes[secret_end]) {
        secret_end += 1;
    }
    let secret_len = secret_end - secret_start;
    if !(30..=45).contains(&secret_len) || !is_right_boundary(bytes, secret_end) {
        return None;
    }
    let secret_bytes = &bytes[secret_start..secret_end];
    if !has_alpha(secret_bytes) || !has_digit(secret_bytes) {
        return None;
    }
    let secret_str = std::str::from_utf8(secret_bytes).ok()?;
    if is_repeated_mask_chars(secret_str) || contains_placeholder_marker(&secret_str.to_ascii_lowercase()) {
        return None;
    }
    Some(secret_end)
}

fn starts_with_url_scheme(bytes: &[u8]) -> bool {
    let Some(colon) = bytes.iter().position(|&b| b == b':') else {
        return false;
    };
    if colon == 0 || !bytes[0].is_ascii_alphabetic() {
        return false;
    }
    if !bytes[1..colon]
        .iter()
        .all(|&b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'.' | b'-'))
    {
        return false;
    }
    bytes[colon..].starts_with(b"://")
}

fn match_url_span(bytes: &[u8], start: usize) -> Option<usize> {
    if start > 0 && is_word_byte(bytes[start - 1]) {
        return None;
    }
    if !bytes[start].is_ascii_alphabetic() {
        return None;
    }
    let mut pos = start + 1;
    while pos < bytes.len() && pos - start < 24 {
        let b = bytes[pos];
        if b.is_ascii_alphanumeric() || matches!(b, b'+' | b'.' | b'-') {
            pos += 1;
        } else {
            break;
        }
    }
    if !bytes[pos..].starts_with(b"://") {
        return None;
    }
    pos += 3;
    let body_start = pos;
    while pos < bytes.len() {
        let b = bytes[pos];
        if b.is_ascii_whitespace() || matches!(b, b')' | b'>' | b']' | b'"' | b'\'' | b'`') {
            break;
        }
        pos += 1;
    }
    if pos == body_start {
        return None;
    }
    Some(pos)
}

fn url_has_credentials(url: &str) -> bool {
    let Some(idx) = url.find("://") else {
        return false;
    };
    let rest = &url[idx + 3..];
    let authority_end = rest
        .find(['/', '?', '#'])
        .unwrap_or(rest.len());
    let authority = &rest[..authority_end];
    let Some(at_idx) = authority.rfind('@') else {
        return false;
    };
    let userinfo = &authority[..at_idx];
    let Some(colon_idx) = userinfo.find(':') else {
        return false;
    };
    let user = &userinfo[..colon_idx];
    let pass = &userinfo[colon_idx + 1..];
    !user.is_empty() && pass.len() >= 6 && !is_placeholder_or_ref(pass)
}

fn find_url_credentials(text: &str) -> Option<(usize, usize)> {
    let bytes = text.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if let Some(end) = match_url_span(bytes, i) {
            if let Ok(url) = std::str::from_utf8(&bytes[i..end]) {
                if url_has_credentials(url) {
                    return Some((i, end));
                }
            }
            i = end;
            continue;
        }
        i += 1;
    }
    None
}

fn is_secret_key_name(key: &str) -> bool {
    let lower = key.to_ascii_lowercase();
    const NOT_SECRET_SUFFIXES: &[&str] = &[
        "url",
        "uri",
        "hint",
        "label",
        "policy",
        "question",
        "prompt",
        "placeholder",
        "example",
        "mask",
        "format",
        "length",
        "count",
        "budget",
        "per_minute",
        "per-minute",
        "per_hour",
        "per-hour",
        "type",
        "kind",
        "name",
        "file",
        "path",
        "dir",
        "tokens",
    ];
    for suffix in NOT_SECRET_SUFFIXES {
        if lower.ends_with(suffix) {
            return false;
        }
    }
    const SECRET_STEMS: &[&str] = &[
        "password",
        "passwd",
        "pwd",
        "secret",
        "api_key",
        "api-key",
        "apikey",
        "access_key",
        "access-key",
        "auth_token",
        "auth-token",
        "bot_token",
        "bot-token",
        "access_token",
        "access-token",
        "private_key",
        "private-key",
        "client_secret",
        "client-secret",
        "credential",
        "token",
    ];
    SECRET_STEMS.iter().any(|stem| {
        if let Some(idx) = lower.find(stem) {
            let before_ok = idx == 0 || !lower.as_bytes()[idx - 1].is_ascii_alphanumeric();
            let after_idx = idx + stem.len();
            let after_ok = after_idx == lower.len()
                || !lower.as_bytes()[after_idx].is_ascii_alphanumeric();
            before_ok && after_ok
        } else {
            false
        }
    })
}

fn is_key_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.' | b'$' | b'/')
}

struct AssignmentMatch {
    val_start: usize,
    val_end: usize,
    key: String,
    value: String,
    quoted: bool,
}

fn scan_line_assignments(line: &str) -> Vec<AssignmentMatch> {
    let bytes = line.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        let sep = bytes[i];
        if sep != b'=' && sep != b':' {
            i += 1;
            continue;
        }
        // Skip '==', ':=', '::', '=>'.
        if sep == b'=' && (bytes.get(i + 1) == Some(&b'=') || bytes.get(i + 1) == Some(&b'>')) {
            i += 2;
            continue;
        }
        if sep == b':' && (bytes.get(i + 1) == Some(&b':') || bytes.get(i + 1) == Some(&b'=')) {
            i += 2;
            continue;
        }
        if i > 0 && matches!(bytes[i - 1], b'!' | b'<' | b'>' | b'=') {
            i += 1;
            continue;
        }
        // Walk backward to read the assignment key (optionally quoted).
        let mut key_end = i;
        while key_end > 0 && matches!(bytes[key_end - 1], b' ' | b'\t') {
            key_end -= 1;
        }
        let mut had_key_quote = None;
        if key_end > 0 && matches!(bytes[key_end - 1], b'"' | b'\'') {
            had_key_quote = Some(bytes[key_end - 1]);
            key_end -= 1;
        }
        let mut key_start = key_end;
        while key_start > 0 && is_key_char(bytes[key_start - 1]) {
            key_start -= 1;
        }
        if let Some(q) = had_key_quote {
            if key_start == 0 || bytes[key_start - 1] != q {
                i += 1;
                continue;
            }
        }
        if key_start == key_end {
            i += 1;
            continue;
        }
        let key = match std::str::from_utf8(&bytes[key_start..key_end]) {
            Ok(k) => k,
            Err(_) => {
                i += 1;
                continue;
            }
        };
        if !is_secret_key_name(key) {
            i += 1;
            continue;
        }
        // Walk forward to read the assignment value.
        let mut pos = i + 1;
        while pos < bytes.len() && matches!(bytes[pos], b' ' | b'\t') {
            pos += 1;
        }
        if pos >= bytes.len() {
            break;
        }
        let first = bytes[pos];
        if matches!(first, b'"' | b'\'' | b'`') {
            let quote = first;
            let val_start = pos + 1;
            let mut val_end = val_start;
            while val_end < bytes.len() {
                if bytes[val_end] == quote && (val_end == val_start || bytes[val_end - 1] != b'\\')
                {
                    break;
                }
                val_end += 1;
            }
            if val_end < bytes.len() {
                if let Ok(val) = std::str::from_utf8(&bytes[val_start..val_end]) {
                    out.push(AssignmentMatch {
                        val_start,
                        val_end,
                        key: key.to_string(),
                        value: val.to_string(),
                        quoted: true,
                    });
                }
                i = val_end + 1;
                continue;
            }
            i += 1;
            continue;
        }
        let val_start = pos;
        let mut val_end = pos;
        while val_end < bytes.len() {
            let b = bytes[val_end];
            if b.is_ascii_whitespace()
                || matches!(b, b';' | b',' | b')' | b'}' | b'"' | b'\'' | b'`')
            {
                break;
            }
            val_end += 1;
        }
        if val_end > val_start {
            if let Ok(val) = std::str::from_utf8(&bytes[val_start..val_end]) {
                out.push(AssignmentMatch {
                    val_start,
                    val_end,
                    key: key.to_string(),
                    value: val.to_string(),
                    quoted: false,
                });
            }
            i = val_end;
            continue;
        }
        i += 1;
    }
    out
}

pub fn scan_secrets(text: &str) -> Vec<SecretFinding> {
    let bytes = text.as_bytes();
    let mut findings = Vec::new();
    let mut spans = Vec::new();

    // Pass 1: PEM private key blocks.
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'-' {
            if let Some((s, e)) = find_pem_private_key(bytes, i) {
                push_secret_span(
                    &mut findings,
                    &mut spans,
                    bytes,
                    s,
                    e,
                    "pem_private_key",
                    mask_with_prefix("PEM", e - s),
                );
                i = e;
                continue;
            }
        }
        i += 1;
    }

    // Pass 2: known token prefixes, JWT, Bearer, Telegram, URL credentials.
    i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b's' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"sk-or-v1-", 20, true, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "openrouter_key",
                        mask_with_prefix("sk-or-v1-", e - i),
                    );
                    i = e;
                    continue;
                }
                if let Some(e) = match_prefixed_token(bytes, i, b"sk-ant-", 20, true, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "anthropic_key",
                        mask_with_prefix("sk-ant-", e - i),
                    );
                    i = e;
                    continue;
                }
                if let Some(e) = match_prefixed_token(bytes, i, b"sk-", 24, true, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "sk_api_key",
                        mask_with_prefix("sk-", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'g' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"github_pat_", 22, false, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "github_pat",
                        mask_with_prefix("github_pat_", e - i),
                    );
                    i = e;
                    continue;
                }
                let mut matched = false;
                for prefix in [&b"ghp_"[..], &b"gho_"[..], &b"ghs_"[..], &b"ghu_"[..], &b"ghr_"[..]]
                {
                    if let Some(e) = match_prefixed_token(bytes, i, prefix, 20, false, false) {
                        let p = std::str::from_utf8(prefix).unwrap_or("gh_");
                        push_secret_span(
                            &mut findings,
                            &mut spans,
                            bytes,
                            i,
                            e,
                            "github_token",
                            mask_with_prefix(p, e - i),
                        );
                        i = e;
                        matched = true;
                        break;
                    }
                }
                if matched {
                    continue;
                }
                if let Some(e) = match_prefixed_token(bytes, i, b"glpat-", 16, true, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "gitlab_token",
                        mask_with_prefix("glpat-", e - i),
                    );
                    i = e;
                    continue;
                }
                if let Some(e) = match_prefixed_token(bytes, i, b"gsk_", 24, false, false) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "groq_key",
                        mask_with_prefix("gsk_", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'A' => {
                if let Some(e) = match_aws_key(bytes, i) {
                    let p = if bytes[i..].starts_with(b"AKIA") {
                        "AKIA"
                    } else {
                        "ASIA"
                    };
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "aws_access_key",
                        mask_with_prefix(p, e - i),
                    );
                    i = e;
                    continue;
                }
                if let Some(e) = match_prefixed_token(bytes, i, b"AIza", 35, true, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "google_api_key",
                        mask_with_prefix("AIza", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'x' => {
                let mut matched = false;
                for prefix in [
                    &b"xoxb-"[..],
                    &b"xoxa-"[..],
                    &b"xoxp-"[..],
                    &b"xoxr-"[..],
                    &b"xoxs-"[..],
                ] {
                    if let Some(e) = match_prefixed_token(bytes, i, prefix, 15, true, false) {
                        let p = std::str::from_utf8(prefix).unwrap_or("xox-");
                        push_secret_span(
                            &mut findings,
                            &mut spans,
                            bytes,
                            i,
                            e,
                            "slack_token",
                            mask_with_prefix(p, e - i),
                        );
                        i = e;
                        matched = true;
                        break;
                    }
                }
                if matched {
                    continue;
                }
            }
            b'h' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"hf_", 24, false, false) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "huggingface_token",
                        mask_with_prefix("hf_", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'n' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"npm_", 24, false, false) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "npm_token",
                        mask_with_prefix("npm_", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'p' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"pypi-", 40, true, true) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "pypi_token",
                        mask_with_prefix("pypi-", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'e' => {
                if let Some(e) = match_jwt(bytes, i) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "jwt_token",
                        mask_with_prefix("eyJ", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            b'0'..=b'9' => {
                if let Some(e) = match_telegram_bot_token(bytes, i) {
                    push_secret_span(
                        &mut findings,
                        &mut spans,
                        bytes,
                        i,
                        e,
                        "telegram_bot_token",
                        mask_with_prefix("", e - i),
                    );
                    i = e;
                    continue;
                }
            }
            _ => {}
        }
        i += 1;
    }

    // Pass 3: Bearer tokens and URLs with embedded credentials.
    i = 0;
    while i < bytes.len() {
        if matches!(bytes[i], b'B' | b'b') {
            if let Some((tok_s, tok_e)) = match_bearer_token(bytes, i) {
                push_secret_span(
                    &mut findings,
                    &mut spans,
                    bytes,
                    tok_s,
                    tok_e,
                    "bearer_token",
                    mask_with_prefix("Bearer ", tok_e - tok_s),
                );
                i = tok_e;
                continue;
            }
        }
        if bytes[i].is_ascii_alphabetic() {
            if let Some(end) = match_url_span(bytes, i) {
                if let Ok(url) = std::str::from_utf8(&bytes[i..end]) {
                    if url_has_credentials(url) {
                        push_secret_span(
                            &mut findings,
                            &mut spans,
                            bytes,
                            i,
                            end,
                            "url_credentials",
                            mask_with_prefix("", end - i),
                        );
                        i = end;
                        continue;
                    }
                }
            }
        }
        i += 1;
    }

    // Pass 4: inline KEY=value / KEY: value secret assignments.
    let mut line_start = 0;
    for raw_line in text.split('\n') {
        let line = raw_line.strip_suffix('\r').unwrap_or(raw_line);
        for assign in scan_line_assignments(line) {
            if !assignment_value_looks_secret(&assign.value, assign.quoted) {
                continue;
            }
            let abs_s = line_start + assign.val_start;
            let abs_e = line_start + assign.val_end;
            let _ = &assign.key;
            push_secret_span(
                &mut findings,
                &mut spans,
                bytes,
                abs_s,
                abs_e,
                "secret_assignment",
                mask_with_prefix("", abs_e - abs_s),
            );
        }
        line_start += raw_line.len() + 1;
    }

    findings.sort_by(|a, b| a.line.cmp(&b.line).then_with(|| a.kind.cmp(&b.kind)));
    findings
}

fn is_exec_code_file(rel_path: &str) -> bool {
    let lower = rel_path.to_ascii_lowercase();
    const EXTS: &[&str] = &[".cjs", ".js", ".mjs", ".rs", ".ps1", ".sh", ".py"];
    EXTS.iter().any(|ext| lower.ends_with(ext))
}

fn is_cyrillic_scalar(ch: char) -> bool {
    let cp = ch as u32;
    (0x0400..=0x04FF).contains(&cp)
        || (0x0500..=0x052F).contains(&cp)
        || (0x2DE0..=0x2DFF).contains(&cp)
        || (0xA640..=0xA69F).contains(&cp)
        || (0x1C80..=0x1C8F).contains(&cp)
}

fn is_reserved_domain(domain: &str) -> bool {
    let clean = domain.trim_end_matches('.').to_ascii_lowercase();
    if clean.is_empty() {
        return true;
    }
    if clean == "localhost"
        || clean.ends_with(".localhost")
        || clean == "127.0.0.1"
        || clean == "0.0.0.0"
        || clean == "::1"
        || clean.ends_with(".example")
        || clean.ends_with(".invalid")
    {
        return true;
    }
    const RESERVED: &[&str] = &[
        "example.com",
        "example.org",
        "example.net",
        "example.invalid",
    ];
    RESERVED.iter().any(|d| {
        clean == *d
            || (clean.len() > d.len()
                && clean.ends_with(d)
                && clean.as_bytes()[clean.len() - d.len() - 1] == b'.')
    })
}

fn is_valid_dns_label(label: &[u8]) -> bool {
    !label.is_empty()
        && label.len() <= 63
        && label[0] != b'-'
        && label[label.len() - 1] != b'-'
        && label
            .iter()
            .all(|&b| b.is_ascii_alphanumeric() || b == b'-')
}

fn is_domain_tld(tld: &str) -> bool {
    matches!(
        tld.to_ascii_lowercase().as_str(),
        "com"
            | "org"
            | "net"
            | "ru"
            | "su"
            | "pro"
            | "io"
            | "dev"
            | "app"
            | "ai"
            | "co"
            | "uk"
            | "de"
            | "fr"
            | "nl"
            | "eu"
            | "us"
            | "ca"
            | "au"
            | "biz"
            | "xyz"
            | "site"
            | "online"
            | "shop"
            | "store"
            | "agency"
            | "studio"
            | "digital"
            | "evil"
            | "internal"
            | "me"
            | "tech"
            | "club"
            | "email"
            | "services"
            | "solutions"
    )
}

fn is_email_local_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'+' | b'-')
}

fn is_domain_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'-' || b == b'.'
}

fn match_email_at(bytes: &[u8], at_pos: usize) -> Option<(usize, usize, String)> {
    let mut local_start = at_pos;
    while local_start > 0 && is_email_local_byte(bytes[local_start - 1]) {
        local_start -= 1;
    }
    if local_start == at_pos {
        return None;
    }
    if local_start > 0 && bytes[local_start - 1] == b'@' {
        return None;
    }
    let local = &bytes[local_start..at_pos];
    if !local.iter().any(|b| b.is_ascii_alphanumeric()) {
        return None;
    }
    let dom_start = at_pos + 1;
    let mut dom_end = dom_start;
    while dom_end < bytes.len() && is_domain_char(bytes[dom_end]) {
        dom_end += 1;
    }
    while dom_end > dom_start && bytes[dom_end - 1] == b'.' {
        dom_end -= 1;
    }
    if dom_end <= dom_start {
        return None;
    }
    let dom_bytes = &bytes[dom_start..dom_end];
    let labels: Vec<&[u8]> = dom_bytes.split(|&b| b == b'.').collect();
    if labels.len() < 2 || !labels.iter().all(|l| is_valid_dns_label(l)) {
        return None;
    }
    let tld = labels[labels.len() - 1];
    if !(2..=24).contains(&tld.len()) || !tld.iter().all(|b| b.is_ascii_alphabetic()) {
        return None;
    }
    let domain = std::str::from_utf8(dom_bytes).ok()?.to_string();
    Some((local_start, dom_end, domain))
}

fn match_card_code(bytes: &[u8], start: usize) -> Option<(usize, usize)> {
    if !is_left_boundary(bytes, start) {
        return None;
    }
    let prefix = bytes.get(start..start + 5)?;
    if !prefix.eq_ignore_ascii_case(b"card-") {
        return None;
    }
    let mut pos = start + 5;
    while pos < bytes.len() && bytes[pos].is_ascii_digit() {
        pos += 1;
    }
    let digit_len = pos - (start + 5);
    if digit_len < 3 || !is_right_boundary(bytes, pos) {
        return None;
    }
    let digits = std::str::from_utf8(&bytes[start + 5..pos]).ok()?;
    // Reserved doc/test placeholder ids matching the protocol clean-zone check.
    if matches!(
        digits,
        "001" | "002" | "003" | "004" | "005" | "006" | "007" | "008" | "009" | "099"
    ) {
        return None;
    }
    Some((start, pos))
}

fn extract_url_host(url: &str) -> Option<&str> {
    let idx = url.find("://")?;
    let rest = &url[idx + 3..];
    let authority_end = rest
        .find(['/', '?', '#'])
        .unwrap_or(rest.len());
    let authority = &rest[..authority_end];
    let host_port = authority
        .rsplit('@')
        .next()
        .unwrap_or(authority);
    if let Some(after_open) = host_port.strip_prefix('[') {
        let close = after_open.find(']')?;
        return Some(&after_open[..close]);
    }
    let host = host_port.split(':').next().unwrap_or(host_port);
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

fn match_bare_domain(bytes: &[u8], start: usize) -> Option<usize> {
    if start > 0 {
        let prev = bytes[start - 1];
        if prev.is_ascii_alphanumeric() || matches!(prev, b'_' | b'.' | b'@' | b'-') {
            return None;
        }
    }
    if !bytes[start].is_ascii_alphanumeric() {
        return None;
    }
    let mut pos = start;
    while pos < bytes.len() && is_domain_char(bytes[pos]) {
        pos += 1;
    }
    while pos > start && bytes[pos - 1] == b'.' {
        pos -= 1;
    }
    if pos <= start {
        return None;
    }
    if pos < bytes.len() {
        let next = bytes[pos];
        if next.is_ascii_alphanumeric() || matches!(next, b'_' | b'(' | b'-') {
            return None;
        }
    }
    let slice = &bytes[start..pos];
    let labels: Vec<&[u8]> = slice.split(|&b| b == b'.').collect();
    if labels.len() < 2 || !labels.iter().all(|l| is_valid_dns_label(l)) {
        return None;
    }
    let tld = std::str::from_utf8(labels[labels.len() - 1]).ok()?;
    if !is_domain_tld(tld) {
        return None;
    }
    let full = std::str::from_utf8(slice).ok()?;
    if is_reserved_domain(full) {
        return None;
    }
    Some(pos)
}

pub fn scan_clean_zone(text: &str, rel_path: &str) -> Vec<CleanZoneFinding> {
    let check_cyrillic = is_exec_code_file(rel_path);
    let mut findings = Vec::new();

    for (line_idx, raw_line) in text.split('\n').enumerate() {
        let line_no = line_idx + 1;
        let line = raw_line.strip_suffix('\r').unwrap_or(raw_line);
        let bytes = line.as_bytes();
        let mut covered: Vec<(usize, usize)> = Vec::new();

        // 1. Literal card codes (dynamic concat forms like "card-" + n do not match).
        let mut i = 0;
        while i < bytes.len() {
            if matches!(bytes[i], b'c' | b'C') {
                if let Some((s, e)) = match_card_code(bytes, i) {
                    let found = std::str::from_utf8(&bytes[s..e]).unwrap_or("card");
                    findings.push(CleanZoneFinding {
                        kind: "card_id".to_string(),
                        line: line_no,
                        preview: found.to_string(),
                    });
                    covered.push((s, e));
                    i = e;
                    continue;
                }
            }
            i += 1;
        }

        // 2. Concrete email addresses (excluding RFC 2606 / RFC 6761 reserved domains).
        i = 0;
        while i < bytes.len() {
            if bytes[i] == b'@' {
                if let Some((s, e, domain)) = match_email_at(bytes, i) {
                    covered.push((s, e));
                    if !is_reserved_domain(&domain) {
                        let found = std::str::from_utf8(&bytes[s..e]).unwrap_or("email");
                        findings.push(CleanZoneFinding {
                            kind: "email".to_string(),
                            line: line_no,
                            preview: found.to_string(),
                        });
                    }
                    i = e;
                    continue;
                }
            }
            i += 1;
        }

        // 3. URL hosts (non-example domains inside scheme://...).
        i = 0;
        while i < bytes.len() {
            if bytes[i].is_ascii_alphabetic() {
                if let Some(e) = match_url_span(bytes, i) {
                    covered.push((i, e));
                    if let Ok(url) = std::str::from_utf8(&bytes[i..e]) {
                        if let Some(host) = extract_url_host(url) {
                            if host.contains('.') && !is_reserved_domain(host) {
                                findings.push(CleanZoneFinding {
                                    kind: "domain".to_string(),
                                    line: line_no,
                                    preview: host.to_string(),
                                });
                            }
                        }
                    }
                    i = e;
                    continue;
                }
            }
            i += 1;
        }

        // 4. Bare non-example domains outside emails and URLs.
        i = 0;
        while i < bytes.len() {
            if !spans_overlap(&covered, i, i + 1) && bytes[i].is_ascii_alphanumeric() {
                if let Some(e) = match_bare_domain(bytes, i) {
                    if !spans_overlap(&covered, i, e) {
                        let found = std::str::from_utf8(&bytes[i..e]).unwrap_or("domain");
                        findings.push(CleanZoneFinding {
                            kind: "domain".to_string(),
                            line: line_no,
                            preview: found.to_string(),
                        });
                        covered.push((i, e));
                        i = e;
                        continue;
                    }
                }
            }
            i += 1;
        }

        // 5. Non-ASCII Cyrillic characters in executable code files (prohibition 19).
        if check_cyrillic && !line.is_ascii() {
            let mut count = 0usize;
            let mut first_cp = 0u32;
            for ch in line.chars() {
                if is_cyrillic_scalar(ch) {
                    if count == 0 {
                        first_cp = ch as u32;
                    }
                    count += 1;
                }
            }
            if count > 0 {
                findings.push(CleanZoneFinding {
                    kind: "non_ascii_cyrillic".to_string(),
                    line: line_no,
                    preview: format!("U+{first_cp:04X} ({count} char(s))"),
                });
            }
        }
    }

    findings
}

fn replace_exact_known(input: &str, secrets: &[String]) -> (String, usize) {
    let mut current = input.to_string();
    let mut count = 0usize;
    for secret in secrets {
        if !current.contains(secret.as_str()) {
            continue;
        }
        let replacement = if starts_with_url_scheme(secret.as_bytes())
            && find_url_credentials(secret).is_none()
        {
            "[site]"
        } else {
            "[REDACTED]"
        };
        let mut next = String::with_capacity(current.len());
        let mut rest = current.as_str();
        while let Some(idx) = rest.find(secret.as_str()) {
            next.push_str(&rest[..idx]);
            next.push_str(replacement);
            rest = &rest[idx + secret.len()..];
            count += 1;
        }
        next.push_str(rest);
        current = next;
    }
    (current, count)
}

fn replace_pem_blocks(input: &str) -> (String, usize) {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut last = 0;
    let mut count = 0;
    while i < bytes.len() {
        if bytes[i] == b'-' {
            if let Some((s, e)) = find_pem_private_key(bytes, i) {
                out.push_str(&input[last..s]);
                out.push_str("[REDACTED]");
                last = e;
                i = e;
                count += 1;
                continue;
            }
        }
        i += 1;
    }
    out.push_str(&input[last..]);
    (out, count)
}

fn trim_url_trailing_punct(bytes: &[u8], start: usize, mut end: usize) -> usize {
    while end > start && matches!(bytes[end - 1], b'.' | b',' | b';' | b':' | b'!' | b'?') {
        end -= 1;
    }
    end
}

fn replace_urls(input: &str) -> (String, usize) {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut last = 0;
    let mut count = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_alphabetic() {
            if let Some(raw_end) = match_url_span(bytes, i) {
                let end = trim_url_trailing_punct(bytes, i, raw_end);
                if end > i {
                    let url = &input[i..end];
                    let replacement = if url_has_credentials(url) {
                        "[REDACTED]"
                    } else {
                        "[site]"
                    };
                    out.push_str(&input[last..i]);
                    out.push_str(replacement);
                    last = end;
                    i = end;
                    count += 1;
                    continue;
                }
            }
        }
        i += 1;
    }
    out.push_str(&input[last..]);
    (out, count)
}

fn replace_emails(input: &str) -> (String, usize) {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut last = 0;
    let mut count = 0;
    while i < bytes.len() {
        if bytes[i] == b'@' {
            if let Some((s, e, _domain)) = match_email_at(bytes, i) {
                if s >= last {
                    out.push_str(&input[last..s]);
                    out.push_str("[email]");
                    last = e;
                    i = e;
                    count += 1;
                    continue;
                }
            }
        }
        i += 1;
    }
    out.push_str(&input[last..]);
    (out, count)
}

fn match_long_alnum_secret(bytes: &[u8], start: usize, min_len: usize) -> Option<usize> {
    if !is_left_boundary(bytes, start) || !bytes[start].is_ascii_alphanumeric() {
        return None;
    }
    let mut pos = start;
    while pos < bytes.len() && bytes[pos].is_ascii_alphanumeric() {
        pos += 1;
    }
    let len = pos - start;
    if len < min_len || !is_right_boundary(bytes, pos) {
        return None;
    }
    let slice = &bytes[start..pos];
    if !has_alpha(slice) || !has_digit(slice) {
        return None;
    }
    Some(pos)
}

fn replace_secret_patterns(input: &str) -> (String, usize) {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut last = 0;
    let mut count = 0;
    while i < bytes.len() {
        let mut matched_span: Option<(usize, usize)> = None;
        match bytes[i] {
            b's' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"sk-or-v1-", 20, true, true)
                    .or_else(|| match_prefixed_token(bytes, i, b"sk-ant-", 20, true, true))
                    .or_else(|| match_prefixed_token(bytes, i, b"sk-", 24, true, true))
                {
                    matched_span = Some((i, e));
                }
            }
            b'g' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"github_pat_", 22, false, true)
                    .or_else(|| match_prefixed_token(bytes, i, b"ghp_", 20, false, false))
                    .or_else(|| match_prefixed_token(bytes, i, b"gho_", 20, false, false))
                    .or_else(|| match_prefixed_token(bytes, i, b"ghs_", 20, false, false))
                    .or_else(|| match_prefixed_token(bytes, i, b"ghu_", 20, false, false))
                    .or_else(|| match_prefixed_token(bytes, i, b"ghr_", 20, false, false))
                    .or_else(|| match_prefixed_token(bytes, i, b"glpat-", 16, true, true))
                    .or_else(|| match_prefixed_token(bytes, i, b"gsk_", 24, false, false))
                {
                    matched_span = Some((i, e));
                }
            }
            b'A' => {
                if let Some(e) = match_aws_key(bytes, i)
                    .or_else(|| match_prefixed_token(bytes, i, b"AIza", 35, true, true))
                {
                    matched_span = Some((i, e));
                }
            }
            b'x' => {
                for prefix in [
                    &b"xoxb-"[..],
                    &b"xoxa-"[..],
                    &b"xoxp-"[..],
                    &b"xoxr-"[..],
                    &b"xoxs-"[..],
                ] {
                    if let Some(e) = match_prefixed_token(bytes, i, prefix, 15, true, false) {
                        matched_span = Some((i, e));
                        break;
                    }
                }
            }
            b'h' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"hf_", 24, false, false) {
                    matched_span = Some((i, e));
                }
            }
            b'n' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"npm_", 24, false, false) {
                    matched_span = Some((i, e));
                }
            }
            b'p' => {
                if let Some(e) = match_prefixed_token(bytes, i, b"pypi-", 40, true, true) {
                    matched_span = Some((i, e));
                }
            }
            b'e' => {
                if let Some(e) = match_jwt(bytes, i) {
                    matched_span = Some((i, e));
                }
            }
            b'B' | b'b' => {
                if let Some((tok_s, tok_e)) = match_bearer_token(bytes, i) {
                    matched_span = Some((tok_s, tok_e));
                }
            }
            b'0'..=b'9' => {
                if let Some(e) = match_telegram_bot_token(bytes, i) {
                    matched_span = Some((i, e));
                }
            }
            _ => {}
        }
        if matched_span.is_none() && bytes[i].is_ascii_alphanumeric() {
            if let Some(e) = match_long_alnum_secret(bytes, i, 32) {
                matched_span = Some((i, e));
            }
        }
        if let Some((s, e)) = matched_span {
            out.push_str(&input[last..s]);
            out.push_str("[REDACTED]");
            last = e;
            i = e;
            count += 1;
            continue;
        }
        i += 1;
    }
    out.push_str(&input[last..]);
    (out, count)
}

fn replace_inline_assignments(input: &str) -> (String, usize) {
    let mut out = String::with_capacity(input.len());
    let mut count = 0usize;
    let segments: Vec<&str> = input.split('\n').collect();
    for (idx, raw_line) in segments.iter().enumerate() {
        if idx > 0 {
            out.push('\n');
        }
        let (line, cr) = if let Some(stripped) = raw_line.strip_suffix('\r') {
            (stripped, "\r")
        } else {
            (*raw_line, "")
        };
        let assigns = scan_line_assignments(line);
        if assigns.is_empty() {
            out.push_str(line);
            out.push_str(cr);
            continue;
        }
        let mut last = 0usize;
        for assign in assigns {
            if assign.val_start < last || !assignment_value_looks_secret(&assign.value, assign.quoted)
            {
                continue;
            }
            out.push_str(&line[last..assign.val_start]);
            out.push_str("[REDACTED]");
            last = assign.val_end;
            count += 1;
        }
        out.push_str(&line[last..]);
        out.push_str(cr);
    }
    (out, count)
}

pub fn check_residue(text: &str, known_secrets: &[String]) -> Vec<&'static str> {
    let filtered = filter_known_secrets(known_secrets);
    let mut reasons = Vec::new();
    for secret in &filtered {
        if text.contains(secret.as_str()) {
            reasons.push("known_secret_remains");
            break;
        }
    }
    if !scan_secrets(text).is_empty() {
        reasons.push("secret_pattern_remains");
    }
    let bytes = text.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'@' && match_email_at(bytes, i).is_some() {
            reasons.push("email_remains");
            break;
        }
        i += 1;
    }
    i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_alphabetic() && match_url_span(bytes, i).is_some() {
            reasons.push("url_remains");
            break;
        }
        i += 1;
    }
    i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_alphanumeric() {
            if let Some(e) = match_long_alnum_secret(bytes, i, 24) {
                let _ = e;
                reasons.push("long_token_residue");
                break;
            }
        }
        i += 1;
    }
    reasons
}

pub fn scrub_text(text: &str, known_secrets: &[String]) -> ScrubResult {
    let filtered = filter_known_secrets(known_secrets);
    let mut total = 0usize;

    let (step1, c1) = replace_exact_known(text, &filtered);
    total += c1;
    let (step2, c2) = replace_pem_blocks(&step1);
    total += c2;
    let (step3, c3) = replace_urls(&step2);
    total += c3;
    let (step4, c4) = replace_emails(&step3);
    total += c4;
    let (step5, c5) = replace_secret_patterns(&step4);
    total += c5;
    let (step6, c6) = replace_inline_assignments(&step5);
    total += c6;

    let residue_reasons = check_residue(&step6, &filtered);
    let residue_clean = residue_reasons.is_empty();
    ScrubResult {
        scrubbed: if residue_clean { step6 } else { String::new() },
        replacements: total,
        residue_clean,
        residue_reasons,
    }
}

fn bump_count(counts: &mut BTreeMap<String, usize>, key: &str) {
    *counts.entry(key.to_string()).or_insert(0) += 1;
}

fn match_plumb_url_span(text: &str, start: usize) -> Option<usize> {
    let bytes = text.as_bytes();
    if start > 0 && is_word_byte(bytes[start - 1]) {
        return None;
    }
    if !bytes[start].is_ascii_alphabetic() {
        return None;
    }
    let mut pos = start + 1;
    while pos < bytes.len() && pos - start < 24 {
        let b = bytes[pos];
        if b.is_ascii_alphanumeric() || matches!(b, b'+' | b'.' | b'-') {
            pos += 1;
        } else {
            break;
        }
    }
    if !bytes[pos..].starts_with(b"://") {
        return None;
    }
    let body_start = pos + 3;
    let mut end = body_start;
    for (rel, ch) in text[body_start..].char_indices() {
        if ch.is_whitespace() || matches!(ch, ')' | '>' | ']' | '"' | '\'' | '`') {
            break;
        }
        end = body_start + rel + ch.len_utf8();
    }
    if end == body_start {
        None
    } else {
        Some(end)
    }
}

fn match_plumb_email_at(bytes: &[u8], at_pos: usize) -> Option<(usize, usize)> {
    let mut local_start = at_pos;
    while local_start > 0 && is_email_local_byte(bytes[local_start - 1]) {
        local_start -= 1;
    }
    if local_start == at_pos {
        return None;
    }
    let mut p = at_pos + 1;
    let seg_start = p;
    while p < bytes.len() && (is_word_byte(bytes[p]) || bytes[p] == b'-') {
        p += 1;
    }
    if p == seg_start {
        return None;
    }
    let mut dots = 0usize;
    while p < bytes.len() && bytes[p] == b'.' {
        let next_start = p + 1;
        let mut next_end = next_start;
        while next_end < bytes.len() && (is_word_byte(bytes[next_end]) || bytes[next_end] == b'-')
        {
            next_end += 1;
        }
        if next_end == next_start {
            break;
        }
        dots += 1;
        p = next_end;
    }
    if dots == 0 {
        return None;
    }
    Some((local_start, p))
}

fn match_plumb_prefixed_token(bytes: &[u8], start: usize) -> Option<usize> {
    const PREFIXES: &[&[u8]] = &[
        b"sk", b"pk", b"ghp", b"gho", b"xoxa", b"xoxb", b"xoxp", b"AKIA",
    ];
    if !is_left_boundary(bytes, start) {
        return None;
    }
    let mut after_prefix = None;
    for prefix in PREFIXES {
        if bytes[start..].starts_with(prefix) {
            after_prefix = Some(start + prefix.len());
            break;
        }
    }
    let mut p = after_prefix?;
    if p < bytes.len() && matches!(bytes[p], b'-' | b'_') {
        p += 1;
    }
    let body_start = p;
    while p < bytes.len() && is_token_byte(bytes[p]) {
        p += 1;
    }
    if p - body_start < 16 || !is_right_boundary(bytes, p) {
        return None;
    }
    Some(p)
}

fn match_plumb_long_token(bytes: &[u8], start: usize) -> Option<usize> {
    if !is_left_boundary(bytes, start) || !bytes[start].is_ascii_alphanumeric() {
        return None;
    }
    let mut p = start;
    while p < bytes.len() && bytes[p].is_ascii_alphanumeric() {
        p += 1;
    }
    if p - start < 32 || !is_right_boundary(bytes, p) {
        return None;
    }
    Some(p)
}

fn match_plumb_ip(bytes: &[u8], start: usize) -> Option<usize> {
    if !is_left_boundary(bytes, start) || !bytes[start].is_ascii_digit() {
        return None;
    }
    let mut p = start;
    for octet in 0..4 {
        if octet > 0 {
            if p >= bytes.len() || bytes[p] != b'.' {
                return None;
            }
            p += 1;
        }
        let d_start = p;
        while p < bytes.len() && bytes[p].is_ascii_digit() && p - d_start < 3 {
            p += 1;
        }
        if p == d_start {
            return None;
        }
    }
    if !is_right_boundary(bytes, p) {
        return None;
    }
    Some(p)
}

fn match_plumb_phone(bytes: &[u8], start: usize) -> Option<(usize, bool)> {
    let digit_start = if bytes[start] == b'+' {
        if start + 1 >= bytes.len() || !bytes[start + 1].is_ascii_digit() {
            return None;
        }
        start + 1
    } else if bytes[start].is_ascii_digit() {
        start
    } else {
        return None;
    };
    let mut p = digit_start + 1;
    while p < bytes.len()
        && (bytes[p].is_ascii_digit()
            || matches!(bytes[p], b' ' | b'\t' | b'(' | b')' | b'.' | b'-'))
    {
        p += 1;
    }
    while p > digit_start + 1 && !bytes[p - 1].is_ascii_digit() {
        p -= 1;
    }
    if p - digit_start < 10 || !bytes[p - 1].is_ascii_digit() {
        return None;
    }
    let digit_count = bytes[digit_start..p]
        .iter()
        .filter(|&&b| b.is_ascii_digit())
        .count();
    Some((p, digit_count >= 10))
}

fn match_plumb_win_path(text: &str, start: usize) -> Option<usize> {
    let bytes = text.as_bytes();
    if start + 3 >= bytes.len()
        || !is_left_boundary(bytes, start)
        || !bytes[start].is_ascii_alphabetic()
        || bytes[start + 1] != b':'
        || !matches!(bytes[start + 2], b'\\' | b'/')
    {
        return None;
    }
    let body_start = start + 3;
    let mut end = body_start;
    for (rel, ch) in text[body_start..].char_indices() {
        if ch.is_whitespace() || matches!(ch, ',' | ';' | ')' | '"' | '\'' | '`') {
            break;
        }
        end = body_start + rel + ch.len_utf8();
    }
    if end > body_start {
        Some(end)
    } else {
        None
    }
}

fn match_plumb_unix_path(text: &str, start: usize) -> Option<usize> {
    const ROOTS: &[&str] = &[
        "home", "Users", "var", "etc", "root", "opt", "srv", "mnt",
    ];
    let bytes = text.as_bytes();
    if bytes[start] != b'/' {
        return None;
    }
    if start > 0 && (is_word_byte(bytes[start - 1]) || bytes[start - 1] == b'.') {
        return None;
    }
    let after_slash = &text[start + 1..];
    let mut body_start = None;
    for root_seg in ROOTS {
        if let Some(rest) = after_slash.strip_prefix(root_seg) {
            if rest.starts_with('/') {
                body_start = Some(start + 1 + root_seg.len() + 1);
                break;
            }
        }
    }
    let body_start = body_start?;
    let mut end = body_start;
    for (rel, ch) in text[body_start..].char_indices() {
        if ch.is_whitespace() || matches!(ch, ',' | ';' | ')' | '"' | '\'' | '`') {
            break;
        }
        end = body_start + rel + ch.len_utf8();
    }
    if end > body_start {
        Some(end)
    } else {
        None
    }
}

fn has_plumb_credential_assignment(text: &str) -> bool {
    const KEYWORDS: &[&str] = &[
        "password",
        "passwd",
        "pwd",
        "token",
        "secret",
        "api_key",
        "api-key",
        "apikey",
        "\u{043f}\u{0430}\u{0440}\u{043e}\u{043b}\u{044c}",
        "\u{043a}\u{043b}\u{044e}\u{0447}",
    ];
    let lower = text.to_lowercase();
    let is_word_ch = |ch: char| ch.is_alphanumeric() || ch == '_';
    for kw in KEYWORDS {
        let mut from = 0;
        while let Some(pos) = lower[from..].find(kw) {
            let abs = from + pos;
            let end = abs + kw.len();
            let before_ok = lower[..abs]
                .chars()
                .next_back()
                .is_none_or(|c| !is_word_ch(c));
            let after_ok = lower[end..].chars().next().is_none_or(|c| !is_word_ch(c));
            if before_ok && after_ok {
                let mut rest = lower[end..].trim_start();
                if rest.starts_with(':') || rest.starts_with('=') {
                    rest = rest[1..].trim_start();
                    if let Some(first_val) = rest.chars().next() {
                        if first_val != '[' {
                            return true;
                        }
                    }
                }
            }
            let step = lower[abs..].chars().next().map_or(1, char::len_utf8);
            from = abs + step;
        }
    }
    false
}

pub fn plumb_residue(text: &str, secrets: &[(String, String)]) -> Vec<&'static str> {
    let mut why = Vec::new();
    for (val, _) in secrets {
        if !val.is_empty() && text.contains(val.as_str()) {
            why.push("secret value remains");
            break;
        }
    }
    let bytes = text.as_bytes();
    for (idx, &b) in bytes.iter().enumerate() {
        if b == b'@' && match_plumb_email_at(bytes, idx).is_some() {
            why.push("e-mail remains");
            break;
        }
    }
    if has_plumb_credential_assignment(text) {
        why.push("credential assignment remains");
    }
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i].is_ascii_alphanumeric() && match_long_alnum_secret(bytes, i, 24).is_some() {
            why.push("long token-like string remains");
            break;
        }
        i += 1;
    }
    why
}

fn replace_plumb_hosts(
    input: &str,
    site_hosts: &BTreeSet<String>,
    counts: &mut BTreeMap<String, usize>,
) -> String {
    let mut hosts: Vec<&str> = site_hosts.iter().map(String::as_str).collect();
    hosts.sort_by(|a, b| b.len().cmp(&a.len()).then_with(|| a.cmp(b)));
    let mut t = input.to_string();
    for h in hosts {
        if h.is_empty() {
            continue;
        }
        let h_bytes = h.as_bytes();
        let h_len = h_bytes.len();
        let check_left = is_word_byte(h_bytes[0]);
        let check_right = is_word_byte(h_bytes[h_len - 1]);
        let bytes = t.as_bytes();
        if bytes.len() < h_len {
            continue;
        }
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        while i + h_len <= bytes.len() {
            if t.is_char_boundary(i)
                && t.is_char_boundary(i + h_len)
                && bytes[i..i + h_len].eq_ignore_ascii_case(h_bytes)
            {
                let left_ok = !check_left || is_left_boundary(bytes, i);
                let right_ok = !check_right || is_right_boundary(bytes, i + h_len);
                if left_ok && right_ok {
                    out.push_str(&t[last..i]);
                    out.push_str("[site]");
                    last = i + h_len;
                    i += h_len;
                    bump_count(counts, "site");
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }
    t
}

pub fn scrub_plumb(
    text: &str,
    secrets: &[(String, String)],
    site_hosts: &BTreeSet<String>,
) -> PlumbScrubResult {
    let mut counts = BTreeMap::new();
    let mut t = text.to_string();

    // 1. Exact known secret values (longest first) -> [[NAME]].
    for (value, name) in secrets {
        if value.is_empty() || !t.contains(value.as_str()) {
            continue;
        }
        let repl = format!("[[{name}]]");
        let mut next = String::with_capacity(t.len());
        let mut rest = t.as_str();
        while let Some(idx) = rest.find(value.as_str()) {
            next.push_str(&rest[..idx]);
            next.push_str(&repl);
            rest = &rest[idx + value.len()..];
            bump_count(&mut counts, "vars");
        }
        next.push_str(rest);
        t = next;
    }

    // 2a. URLs -> [site] if host in site_hosts, else [url].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i].is_ascii_alphabetic() {
                if let Some(end) = match_plumb_url_span(&t, i) {
                    let is_site = host_of(&t[i..end]).is_some_and(|h| site_hosts.contains(&h));
                    out.push_str(&t[last..i]);
                    if is_site {
                        out.push_str("[site]");
                        bump_count(&mut counts, "site");
                    } else {
                        out.push_str("[url]");
                        bump_count(&mut counts, "url");
                    }
                    last = end;
                    i = end;
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 2b. Bare site hosts -> [site].
    t = replace_plumb_hosts(&t, site_hosts, &mut counts);

    // 3a. Emails -> [email].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i] == b'@' {
                if let Some((s, e)) = match_plumb_email_at(bytes, i) {
                    if s >= last {
                        out.push_str(&t[last..s]);
                        out.push_str("[email]");
                        last = e;
                        i = e;
                        bump_count(&mut counts, "email");
                        continue;
                    }
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 3b. Prefixed tokens -> [token].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if matches!(bytes[i], b's' | b'p' | b'g' | b'x' | b'A') {
                if let Some(e) = match_plumb_prefixed_token(bytes, i) {
                    out.push_str(&t[last..i]);
                    out.push_str("[token]");
                    last = e;
                    i = e;
                    bump_count(&mut counts, "token");
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 3c. Long alphanumeric tokens (32+) -> [token].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i].is_ascii_alphanumeric() {
                if let Some(e) = match_plumb_long_token(bytes, i) {
                    out.push_str(&t[last..i]);
                    out.push_str("[token]");
                    last = e;
                    i = e;
                    bump_count(&mut counts, "token");
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 3d. IPv4 -> [ip].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i].is_ascii_digit() {
                if let Some(e) = match_plumb_ip(bytes, i) {
                    out.push_str(&t[last..i]);
                    out.push_str("[ip]");
                    last = e;
                    i = e;
                    bump_count(&mut counts, "ip");
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 3e. Phone numbers -> [phone].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i] == b'+' || bytes[i].is_ascii_digit() {
                if let Some((e, is_phone)) = match_plumb_phone(bytes, i) {
                    if is_phone {
                        out.push_str(&t[last..i]);
                        out.push_str("[phone]");
                        last = e;
                        bump_count(&mut counts, "phone");
                    }
                    i = e;
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 3f. Windows paths -> [path].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i].is_ascii_alphabetic() {
                if let Some(e) = match_plumb_win_path(&t, i) {
                    out.push_str(&t[last..i]);
                    out.push_str("[path]");
                    last = e;
                    i = e;
                    bump_count(&mut counts, "path");
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    // 3g. Unix paths -> [path].
    {
        let mut out = String::with_capacity(t.len());
        let mut last = 0;
        let mut i = 0;
        let bytes = t.as_bytes();
        while i < bytes.len() {
            if bytes[i] == b'/' {
                if let Some(e) = match_plumb_unix_path(&t, i) {
                    out.push_str(&t[last..i]);
                    out.push_str("[path]");
                    last = e;
                    i = e;
                    bump_count(&mut counts, "path");
                    continue;
                }
            }
            i += 1;
        }
        if last > 0 {
            out.push_str(&t[last..]);
            t = out;
        }
    }

    let residue = plumb_residue(&t, secrets);
    PlumbScrubResult {
        text: if residue.is_empty() { Some(t) } else { None },
        counts,
        residue,
    }
}

fn read_input(args: &CliArgs) -> Result<(Option<String>, String), String> {
    if args.stdin {
        let mut buf = Vec::new();
        io::stdin()
            .read_to_end(&mut buf)
            .map_err(|e| format!("failed to read stdin: {e}"))?;
        if buf.len() > MAX_SCAN_BYTES {
            return Err(format!("stdin exceeds {MAX_SCAN_BYTES} bytes"));
        }
        let text = String::from_utf8(buf).map_err(|e| format!("invalid utf-8 on stdin: {e}"))?;
        return Ok((None, text));
    }
    let path = args
        .file
        .as_deref()
        .ok_or_else(|| "missing --file path".to_string())?;
    let meta = fs::metadata(path).map_err(|e| format!("cannot stat '{path}': {e}"))?;
    if meta.len() as usize > MAX_SCAN_BYTES {
        return Err(format!("file '{path}' exceeds {MAX_SCAN_BYTES} bytes"));
    }
    let buf = fs::read(path).map_err(|e| format!("cannot read '{path}': {e}"))?;
    let sample = &buf[..buf.len().min(8192)];
    if sample.contains(&0) {
        return Ok((Some(path.to_string()), String::new()));
    }
    let text = String::from_utf8(buf).map_err(|e| format!("invalid utf-8 in '{path}': {e}"))?;
    Ok((Some(path.to_string()), text))
}

pub fn run(args: &[String]) -> i32 {
    let parsed = match parse_args(args) {
        Ok(a) => a,
        Err(msg) => {
            eprintln!("forma-core scrub: {msg}");
            print_usage();
            return 2;
        }
    };
    if parsed.help {
        print_usage();
        return 0;
    }

    let (file_opt, text) = match read_input(&parsed) {
        Ok(pair) => pair,
        Err(msg) => {
            eprintln!("forma-core scrub: {msg}");
            return 2;
        }
    };

    if parsed.format == Format::Plumb {
        let plumb_secrets = match parsed.root.as_deref() {
            Some(r) => load_plumb_secrets(Path::new(r), &parsed.site),
            None => {
                let mut site_hosts = BTreeSet::new();
                for h in &parsed.site {
                    if !h.is_empty() {
                        site_hosts.insert(h.clone());
                    }
                }
                PlumbSecrets {
                    secrets: Vec::new(),
                    site_hosts,
                }
            }
        };
        let res = scrub_plumb(&text, &plumb_secrets.secrets, &plumb_secrets.site_hosts);
        println!("{}", res.to_json().to_json_string());
        return if res.residue.is_empty() { 0 } else { 1 };
    }

    let rel_path = match &file_opt {
        Some(f) => relative_path_str(f, parsed.root.as_deref()),
        None => String::new(),
    };
    let file_json = match &file_opt {
        Some(_) => Json::Str(rel_path.clone()),
        None => Json::Str("<stdin>".to_string()),
    };
    let allowed_place = file_opt.is_some() && is_allowed_credential_path(&rel_path);

    let mut out = BTreeMap::new();
    out.insert("mode".to_string(), Json::Str(parsed.mode.as_str().to_string()));
    out.insert("file".to_string(), file_json);

    let exit_code = match parsed.mode {
        Mode::Secrets => {
            let secrets = if allowed_place {
                out.insert("skipped_allowed_place".to_string(), Json::Bool(true));
                Vec::new()
            } else {
                scan_secrets(&text)
            };
            let clean = secrets.is_empty();
            out.insert("clean".to_string(), Json::Bool(clean));
            out.insert(
                "findings".to_string(),
                Json::Arr(secrets.iter().map(SecretFinding::to_json).collect()),
            );
            if clean { 0 } else { 1 }
        }
        Mode::CleanZone => {
            let cz = scan_clean_zone(&text, &rel_path);
            let clean = cz.is_empty();
            out.insert("clean".to_string(), Json::Bool(clean));
            out.insert(
                "findings".to_string(),
                Json::Arr(cz.iter().map(CleanZoneFinding::to_json).collect()),
            );
            if clean { 0 } else { 1 }
        }
        Mode::Scrub => {
            let known = parsed
                .root
                .as_deref()
                .map(|r| load_known_secrets(Path::new(r)))
                .unwrap_or_default();
            let res = scrub_text(&text, &known);
            let clean = res.residue_clean;
            out.insert("clean".to_string(), Json::Bool(clean));
            if let Json::Obj(fields) = res.to_json() {
                for (k, v) in fields {
                    out.insert(k, v);
                }
            }
            if clean { 0 } else { 1 }
        }
        Mode::All => {
            let secrets = if allowed_place {
                out.insert("skipped_allowed_place".to_string(), Json::Bool(true));
                Vec::new()
            } else {
                scan_secrets(&text)
            };
            let cz = scan_clean_zone(&text, &rel_path);
            let mut combined = Vec::with_capacity(secrets.len() + cz.len());
            for s in &secrets {
                if let Json::Obj(mut m) = s.to_json() {
                    m.insert("category".to_string(), Json::Str("secret".to_string()));
                    combined.push(Json::Obj(m));
                }
            }
            for c in &cz {
                if let Json::Obj(mut m) = c.to_json() {
                    m.insert("category".to_string(), Json::Str("clean-zone".to_string()));
                    combined.push(Json::Obj(m));
                }
            }
            let clean = combined.is_empty();
            out.insert("clean".to_string(), Json::Bool(clean));
            out.insert(
                "secrets".to_string(),
                Json::Arr(secrets.iter().map(SecretFinding::to_json).collect()),
            );
            out.insert(
                "clean_zone".to_string(),
                Json::Arr(cz.iter().map(CleanZoneFinding::to_json).collect()),
            );
            out.insert("findings".to_string(), Json::Arr(combined));
            if clean { 0 } else { 1 }
        }
    };

    println!("{}", Json::Obj(out).to_json_string());
    exit_code
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_sk_or() -> String {
        ["sk", "-or-v1-", "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6"].concat()
    }

    fn make_sk_ant() -> String {
        ["sk", "-ant-", "api03-Ab12Cd34Ef56Gh78Ij90Kl12"].concat()
    }

    fn make_sk_generic() -> String {
        ["sk", "-", "proj-Ab12Cd34Ef56Gh78Ij90Kl12Mn34"].concat()
    }

    fn make_ghp() -> String {
        ["ghp", "_", "Rk9mPq3Lx7Vb2Nw8Jf5Hd1Zs4Gt6Yc0AeUi"].concat()
    }

    fn make_gho() -> String {
        ["gho", "_", "Xm4nQp8Rt2Wv6Yz9Ab1Cd3Ef5Gh7Jk0LmNp"].concat()
    }

    fn make_ghs() -> String {
        ["ghs", "_", "Zr8kMn3Qp6Tv9Wx2Yb5Cd7Ef1Gh4Jk0LpQr"].concat()
    }

    fn make_gh_pat() -> String {
        ["github", "_pat_", "11AbCdEfGhIjKlMnOpQrStUvWxYz0123456"].concat()
    }

    fn make_aws() -> String {
        ["AKIA", "IOSFODNN7EXAMPLE"].concat()
    }

    fn make_google() -> String {
        ["AIza", "SyAb12Cd34Ef56Gh78Ij90Kl12Mn34Op56Q"].concat()
    }

    fn make_jwt() -> String {
        [
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
            ".eyJzdWIiOiIxMjM0NTY3ODkwIn0",
            ".dozjgNryP4J3jVmNHl0w5N0UXtuxEBrKfyoBfjbVoww",
        ]
        .concat()
    }

    fn make_pem() -> String {
        [
            "-----BEGIN ",
            "RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END ",
            "RSA PRIVATE KEY-----",
        ]
        .concat()
    }

    fn make_tg_token() -> String {
        ["123456789", ":", "AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"].concat()
    }

    fn make_temp_dir(label: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "forma_scrub_test_{label}_{}_{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn detects_openrouter_anthropic_and_sk_keys_without_leaking() {
        let or_key = make_sk_or();
        let ant_key = make_sk_ant();
        let gen_key = make_sk_generic();
        let text = format!("line1 {or_key}\nline2 {ant_key}\nline3 {gen_key}\n");
        let findings = scan_secrets(&text);
        assert_eq!(findings.len(), 3, "findings: {findings:?}");
        assert_eq!(findings[0].kind, "openrouter_key");
        assert_eq!(findings[0].line, 1);
        assert_eq!(findings[1].kind, "anthropic_key");
        assert_eq!(findings[1].line, 2);
        assert_eq!(findings[2].kind, "sk_api_key");
        assert_eq!(findings[2].line, 3);
        for (f, raw) in findings.iter().zip([&or_key, &ant_key, &gen_key]) {
            assert!(!f.masked_preview.contains(raw));
            assert!(f.masked_preview.contains("***"));
            let secret_tail = &raw[raw.len() - 10..];
            assert!(!f.masked_preview.contains(secret_tail));
        }
    }

    #[test]
    fn detects_github_aws_google_jwt_bearer_pem_telegram_and_url_creds() {
        let ghp = make_ghp();
        let gho = make_gho();
        let ghs = make_ghs();
        let pat = make_gh_pat();
        let aws = make_aws();
        let ggl = make_google();
        let jwt = make_jwt();
        let pem = make_pem();
        let tg = make_tg_token();
        let bearer = ["Bearer", " ", "Zt9vXy3wUv7rQp2mNk6jHg4f"].concat();
        let url_cred = [
            "postgres", "://", "admin", ":", "S3cr3tP4ss", "@", "db.example.com:5432/app",
        ]
        .concat();

        let text = format!(
            "{ghp}\n{gho}\n{ghs}\n{pat}\n{aws}\n{ggl}\n{jwt}\n{bearer}\n{pem}\nhttps://api.example.com/bot{tg}/sendMessage\n{url_cred}\n"
        );
        let findings = scan_secrets(&text);
        let kinds: Vec<&str> = findings.iter().map(|f| f.kind.as_str()).collect();
        for expected in [
            "github_token",
            "github_pat",
            "aws_access_key",
            "google_api_key",
            "jwt_token",
            "bearer_token",
            "pem_private_key",
            "telegram_bot_token",
            "url_credentials",
        ] {
            assert!(kinds.contains(&expected), "missing {expected} in {kinds:?}");
        }
        assert_eq!(
            findings.iter().filter(|f| f.kind == "github_token").count(),
            3
        );
        for raw in [&ghp, &gho, &ghs, &pat, &aws, &ggl, &jwt, &tg, "S3cr3tP4ss", "MIIEowIBAAKCAQEA"] {
            assert!(
                findings.iter().all(|f| !f.masked_preview.contains(raw)),
                "raw value leaked in preview"
            );
        }
    }

    #[test]
    fn detects_inline_assignments_and_ignores_placeholders() {
        let real_pwd = ["Kj9!mQ2#", "vX7@Lp5$"].concat();
        let real_tok = ["a1b2c3d4", "e5f67890", "a1b2c3d4", "e5f67890"].concat();
        let text = [
            format!("DB_PASSWORD=\"{real_pwd}\""),
            format!("API_TOKEN={real_tok}"),
            "OPENAI_API_KEY=your_key_here".to_string(),
            "API_KEY=xxx".to_string(),
            "API_KEY=xxxxxxxxxxxx".to_string(),
            "API_KEY=[[openai-key]]".to_string(),
            "API_KEY=VARIABLE_NAME".to_string(),
            "SECRET=${MY_SECRET}".to_string(),
            "TOKEN=<your-token>".to_string(),
            "PASSWORD=\"changeme\"".to_string(),
            "TOKEN=\"sk-your-key-here\"".to_string(),
            "API_KEY=process.env.OPENAI_API_KEY".to_string(),
            "access_token_url: \"https://auth.example.com/token\"".to_string(),
            "max_tokens = 4096".to_string(),
            "SECRET=\"[REDACTED]\"".to_string(),
        ]
        .join("\n");

        let findings = scan_secrets(&text);
        assert_eq!(findings.len(), 2, "findings: {findings:?}");
        assert_eq!(findings[0].line, 1);
        assert_eq!(findings[0].kind, "secret_assignment");
        assert!(!findings[0].masked_preview.contains(&real_pwd));
        assert_eq!(findings[1].line, 2);
        assert_eq!(findings[1].kind, "secret_assignment");
        assert!(!findings[1].masked_preview.contains(&real_tok));
    }

    #[test]
    fn ignores_non_secret_prefixes_and_public_certs() {
        let text = [
            "sk-your-openrouter-placeholder-value-here",
            "ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
            "-----BEGIN CERTIFICATE-----",
            "MIIB",
            "-----END CERTIFICATE-----",
            "const note = 'plain text without secrets';",
            "let secret_str = std::str::from_utf8(secret_bytes).ok()?;",
        ]
        .join("\n");
        let findings = scan_secrets(&text);
        assert!(findings.is_empty(), "unexpected findings: {findings:?}");
    }

    #[test]
    fn clean_zone_detects_card_codes_and_ignores_concat_and_reserved() {
        let real_card = ["card", "-", "412"].concat();
        let reserved_card = ["card", "-", "001"].concat();
        let reserved_card_99 = ["card", "-", "099"].concat();
        let concat_line = "const id = 'card-' + '412';";
        let template_line = "const refName = `card-${num}`;";
        let text = format!(
            "see {real_card} here\n{reserved_card} and {reserved_card_99}\n{concat_line}\n{template_line}\ndiscard-412\n"
        );
        let findings = scan_clean_zone(&text, "src/tool.rs");
        assert_eq!(findings.len(), 1, "findings: {findings:?}");
        assert_eq!(findings[0].kind, "card_id");
        assert_eq!(findings[0].line, 1);
        assert_eq!(findings[0].preview, real_card);
    }

    #[test]
    fn clean_zone_detects_real_email_and_allows_example_domains() {
        let real_email = ["desk", "@", "acme-corp", ".org"].concat();
        let lookalike_email = ["kit", "@", "example", ".com.evil"].concat();
        let text = format!(
            "ok: kit@example.com team@example.org a@example.net x@docs.example.invalid\n\
             bad1: {real_email}\n\
             bad2: {lookalike_email}\n"
        );
        let findings = scan_clean_zone(&text, "AGENTS.md");
        assert_eq!(findings.len(), 2, "findings: {findings:?}");
        assert_eq!(findings[0].kind, "email");
        assert_eq!(findings[0].line, 2);
        assert_eq!(findings[1].kind, "email");
        assert_eq!(findings[1].line, 3);
    }

    #[test]
    fn clean_zone_detects_non_example_domains_without_filename_fps() {
        let bad_url = ["https://", "client-portal", ".pro/api"].concat();
        let bad_bare = ["mybrand", ".ru"].concat();
        let lookalike = ["example", ".com.evil"].concat();
        let text = format!(
            "ok: https://example.com/a https://sub.example.org/b files: clean-zone.cjs scrub.rs Cargo.toml\n\
             bad1: {bad_url}\n\
             bad2: visit {bad_bare}\n\
             bad3: {lookalike}\n"
        );
        let findings = scan_clean_zone(&text, "doc.md");
        assert_eq!(findings.len(), 3, "findings: {findings:?}");
        assert!(findings.iter().all(|f| f.kind == "domain"));
        assert_eq!(findings[0].line, 2);
        assert_eq!(findings[1].line, 3);
        assert_eq!(findings[2].line, 4);
    }

    #[test]
    fn clean_zone_detects_cyrillic_only_in_executable_code() {
        let cyr_word = "\u{043f}\u{0440}\u{0438}\u{0432}\u{0435}\u{0442}";
        let text = format!("// {cyr_word}\nconst x = 1;\n");
        for exec in ["a.cjs", "b.js", "c.mjs", "d.rs"] {
            let f = scan_clean_zone(&text, exec);
            assert_eq!(f.len(), 1, "expected cyrillic finding in {exec}: {f:?}");
            assert_eq!(f[0].kind, "non_ascii_cyrillic");
            assert_eq!(f[0].line, 1);
            assert!(f[0].preview.is_ascii());
        }
        assert!(scan_clean_zone(&text, "notes.md").is_empty());
        assert!(scan_clean_zone(&text, "").is_empty());
    }

    #[test]
    fn scrub_replaces_known_secrets_patterns_emails_and_urls() {
        let known = "Zq9Xw3LpT7vRm2Kd".to_string();
        let key = make_sk_or();
        let email = ["ops", "@", "acme-corp", ".org"].concat();
        let url = ["https://", "portal", ".acme-corp.org/hook"].concat();
        let pwd = ["Kj9!mQ2#", "vX7@Lp5$"].concat();
        let text = format!(
            "secret={known} key={key} mail={email} site={url}. password=\"{pwd}\""
        );
        let res = scrub_text(&text, std::slice::from_ref(&known));
        assert!(res.residue_clean, "reasons: {:?}", res.residue_reasons);
        assert!(res.replacements >= 5, "replacements: {}", res.replacements);
        assert!(res.scrubbed.contains("[REDACTED]"));
        assert!(res.scrubbed.contains("[email]"));
        assert!(res.scrubbed.contains("[site]."));
        for leaked in [&known, &key, &email, &url, &pwd] {
            assert!(!res.scrubbed.contains(leaked), "leaked {leaked}");
        }
    }

    #[test]
    fn scrub_fails_closed_on_surviving_residue() {
        // 27-char unprefixed mixed alphanumeric token triggers fail-closed residue gate.
        let unprefixed = ["aB3dE5fG7hJ", "9kL2mN4pQ6r", "S8tU0"].concat();
        let text = format!("use raw token {unprefixed} now");
        let res = scrub_text(&text, &[]);
        assert!(!res.residue_clean);
        assert!(res.scrubbed.is_empty(), "must withhold scrubbed output");
        assert!(res.residue_reasons.contains(&"long_token_residue"));
    }

    #[test]
    fn check_residue_catches_known_secret_email_and_url() {
        let known = "SecretEnvVal1234".to_string();
        let email = ["user", "@", "acme", ".org"].concat();
        let url = ["https://", "acme", ".org/x"].concat();
        assert!(check_residue(&format!("val {known}"), &[known]).contains(&"known_secret_remains"));
        assert!(check_residue(&format!("mail {email}"), &[]).contains(&"email_remains"));
        assert!(check_residue(&format!("go {url}"), &[]).contains(&"url_remains"));
        assert!(check_residue("clean text [REDACTED] [email] [site]", &[]).is_empty());
    }

    #[test]
    fn allowed_credential_paths_and_env_loader() {
        assert!(is_allowed_credential_path(".env"));
        assert!(is_allowed_credential_path("VARS/credentials.md"));
        assert!(is_allowed_credential_path("project\\VARS\\credentials.md"));
        assert!(!is_allowed_credential_path(".env.local"));
        assert!(!is_allowed_credential_path("sub/.env"));

        let dir = make_temp_dir("env");
        let env_secret = ["MyEnv", "Tok98765432"].concat();
        fs::write(
            dir.join(".env"),
            format!("# comment\nexport API_KEY=\"{env_secret}\"\nFLAG=true\nSHORT=abc\n"),
        )
        .unwrap();
        let loaded = load_known_secrets(&dir);
        assert_eq!(loaded, vec![env_secret]);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cli_run_handles_modes_and_exit_codes() {
        assert_eq!(run(&[]), 2);
        assert_eq!(run(&["--stdin".to_string(), "--mode".to_string(), "bogus".to_string()]), 2);

        let dir = make_temp_dir("cli");
        let secret = ["EnvOnly", "Secret987654"].concat();
        fs::write(dir.join(".env"), format!("APP_SECRET={secret}\n")).unwrap();
        let clean_file = dir.join("clean.rs");
        fs::write(&clean_file, "fn main() {}\n").unwrap();
        let bad_file = dir.join("bad.rs");
        fs::write(&bad_file, format!("const K: &str = \"{}\";\n", make_sk_or())).unwrap();
        let env_file = dir.join(".env");

        let clean_code = run(&[
            "--file".to_string(),
            clean_file.to_string_lossy().to_string(),
            "--root".to_string(),
            dir.to_string_lossy().to_string(),
            "--mode".to_string(),
            "all".to_string(),
        ]);
        assert_eq!(clean_code, 0);

        let bad_code = run(&[
            "--file".to_string(),
            bad_file.to_string_lossy().to_string(),
            "--root".to_string(),
            dir.to_string_lossy().to_string(),
            "--mode".to_string(),
            "secrets".to_string(),
        ]);
        assert_eq!(bad_code, 1);

        let skipped_env_code = run(&[
            "--file".to_string(),
            env_file.to_string_lossy().to_string(),
            "--root".to_string(),
            dir.to_string_lossy().to_string(),
            "--mode".to_string(),
            "secrets".to_string(),
        ]);
        assert_eq!(skipped_env_code, 0);

        let scrub_file = dir.join("note.txt");
        fs::write(&scrub_file, format!("token {secret}\n")).unwrap();
        let scrub_code = run(&[
            "--file".to_string(),
            scrub_file.to_string_lossy().to_string(),
            "--root".to_string(),
            dir.to_string_lossy().to_string(),
            "--mode".to_string(),
            "scrub".to_string(),
        ]);
        assert_eq!(scrub_code, 0);

        let residue_file = dir.join("residue.txt");
        let raw_27 = ["aB3dE5fG7hJ", "9kL2mN4pQ6r", "S8tU0"].concat();
        fs::write(&residue_file, format!("raw {raw_27}\n")).unwrap();
        let residue_code = run(&[
            "--file".to_string(),
            residue_file.to_string_lossy().to_string(),
            "--mode".to_string(),
            "scrub".to_string(),
        ]);
        assert_eq!(residue_code, 1);

        let cz_bad_file = dir.join("trace.js");
        let card_tok = ["card", "-", "731"].concat();
        fs::write(&cz_bad_file, format!("// {card_tok}\n")).unwrap();
        let cz_code = run(&[
            "--file".to_string(),
            cz_bad_file.to_string_lossy().to_string(),
            "--mode".to_string(),
            "clean-zone".to_string(),
        ]);
        assert_eq!(cz_code, 1);

        let missing_code = run(&[
            "--file".to_string(),
            dir.join("missing.txt").to_string_lossy().to_string(),
        ]);
        assert_eq!(missing_code, 2);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn plumb_loads_env_vars_project_vars_and_site_hosts() {
        let dir = make_temp_dir("plumb_load");
        let env_tok = ["zq9Xw3Lp", "T7vRm2Kd", "B8nYc5HfJ"].concat();
        let vars_pass = ["Hunter", "-Test-", "Pass-77"].concat();
        let proj_key = ["Proj", "Secret", "998877"].concat();
        fs::write(
            dir.join(".env"),
            format!("API_TOKEN={env_tok}\nSITE_URL=https://site-a.example/wp\nFLAG=true\n"),
        )
        .unwrap();
        fs::create_dir_all(dir.join("VARS")).unwrap();
        fs::write(
            dir.join("VARS").join("credentials.md"),
            format!(
                "# creds\n- test_password: {vars_pass}\n| name | value |\n|---|---|\n| test_login | fakelogin_42 |\n"
            ),
        )
        .unwrap();
        fs::create_dir_all(dir.join("project").join("VARS")).unwrap();
        fs::write(
            dir.join("project").join("VARS").join("portal.md"),
            format!("| [[api_key]] | `{proj_key}` |\nurl: https://portal.example/app\n"),
        )
        .unwrap();

        let extra = vec!["custom.example".to_string()];
        let loaded = load_plumb_secrets(&dir, &extra);
        assert!(loaded.site_hosts.contains("site-a.example"));
        assert!(loaded.site_hosts.contains("portal.example"));
        assert!(loaded.site_hosts.contains("custom.example"));
        assert!(loaded
            .secrets
            .iter()
            .any(|(v, n)| v == &env_tok && n == "API_TOKEN"));
        assert!(loaded
            .secrets
            .iter()
            .any(|(v, n)| v == &vars_pass && n == "credentials.test_password"));
        assert!(loaded
            .secrets
            .iter()
            .any(|(v, n)| v == "fakelogin_42" && n == "credentials.test_login"));
        assert!(loaded
            .secrets
            .iter()
            .any(|(v, n)| v == &proj_key && n == "portal.api_key"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn plumb_scrub_masks_all_categories_and_preserves_dates() {
        let dir = make_temp_dir("plumb_scrub");
        let env_tok = ["zq9Xw3Lp", "T7vRm2Kd", "B8nYc5HfJ"].concat();
        let vars_pass = ["Hunter", "-Test-", "Pass-77"].concat();
        let site = "testsite.example";
        let email = ["someone.fake", "@", "mailbox.example"].concat();
        let pk_tok = ["pk", "_test_", "Ab12Cd34Ef56Gh78Ij90"].concat();
        let raw_32 = ["a1b2c3d4e5f6g7h8", "i9j0k1l2m3n4o5p6"].concat();

        fs::write(
            dir.join(".env"),
            format!("API_TOKEN={env_tok}\nSITE_URL=https://{site}/wp\n"),
        )
        .unwrap();
        fs::create_dir_all(dir.join("VARS")).unwrap();
        fs::write(
            dir.join("VARS").join("credentials.md"),
            format!("- test_password: {vars_pass}\n| test_login | fakelogin_42 |\n"),
        )
        .unwrap();

        let loaded = load_plumb_secrets(&dir, &["extra.example".to_string()]);
        let input = format!(
            "login fakelogin_42 pass {vars_pass} tok {env_tok} mail {email} \
             site https://{site}/page bare {site} extra extra.example \
             ext https://other.example.org/docs \
             pk {pk_tok} raw {raw_32} \
             phone +7 912 345-67-89 ip 10.0.0.12 \
             win C:\\Users\\Someone\\a.png nix /var/log/app.log \
             date 2031-10-11."
        );
        let res = scrub_plumb(&input, &loaded.secrets, &loaded.site_hosts);
        assert!(res.residue.is_empty(), "unexpected residue: {:?}", res.residue);
        let out = res.text.expect("clean scrubbed text");
        for leaked in [
            env_tok.as_str(),
            vars_pass.as_str(),
            "fakelogin_42",
            email.as_str(),
            site,
            "extra.example",
            "other.example.org",
            pk_tok.as_str(),
            raw_32.as_str(),
            "912 345",
            "10.0.0.12",
            "Someone",
            "/var/log/app.log",
        ] {
            assert!(!out.contains(leaked), "leaked '{leaked}' in '{out}'");
        }
        assert!(out.contains("[[credentials.test_password]]"));
        assert!(out.contains("[[credentials.test_login]]"));
        assert!(out.contains("[[API_TOKEN]]"));
        assert!(out.contains("[email]"));
        assert!(out.contains("[site]"));
        assert!(out.contains("[url]"));
        assert!(out.contains("[token]"));
        assert!(out.contains("[phone]"));
        assert!(out.contains("[ip]"));
        assert!(out.contains("[path]"));
        assert!(out.contains("2031-10-11"), "dates must survive: {out}");
        assert_eq!(res.counts.get("vars").copied(), Some(3));
        assert_eq!(res.counts.get("site").copied(), Some(3));
        assert_eq!(res.counts.get("url").copied(), Some(1));
        assert_eq!(res.counts.get("email").copied(), Some(1));
        assert_eq!(res.counts.get("token").copied(), Some(2));
        assert_eq!(res.counts.get("ip").copied(), Some(1));
        assert_eq!(res.counts.get("phone").copied(), Some(1));
        assert_eq!(res.counts.get("path").copied(), Some(2));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn plumb_residue_catches_unscrubbed_secrets_and_assignments() {
        let raw_27 = ["aB3dE5fG7hJ", "9kL2mN4pQ6r", "S8tU0"].concat();
        let res_tok = scrub_plumb(&format!("use {raw_27} here"), &[], &BTreeSet::new());
        assert!(res_tok.text.is_none());
        assert!(res_tok
            .residue
            .contains(&"long token-like string remains"));

        let res_assign = scrub_plumb("password: raw_secret_value", &[], &BTreeSet::new());
        assert!(res_assign.text.is_none());
        assert!(res_assign
            .residue
            .contains(&"credential assignment remains"));

        let cyr_assign = "\u{043f}\u{0430}\u{0440}\u{043e}\u{043b}\u{044c}: raw_val";
        let res_cyr = scrub_plumb(cyr_assign, &[], &BTreeSet::new());
        assert!(res_cyr.text.is_none());
        assert!(res_cyr
            .residue
            .contains(&"credential assignment remains"));

        let safe_assign = scrub_plumb(
            "password: [[DB_PASS]] token: [token]",
            &[],
            &BTreeSet::new(),
        );
        assert!(safe_assign.residue.is_empty());
        assert!(safe_assign.text.is_some());
    }

    #[test]
    fn cli_format_plumb_works_with_file_root_and_site() {
        let dir = make_temp_dir("plumb_cli");
        let secret = ["PlumbEnv", "Tok98765432"].concat();
        fs::write(dir.join(".env"), format!("APP_KEY={secret}\n")).unwrap();
        let input_file = dir.join("prompt.txt");
        fs::write(&input_file, format!("call https://my.example/a with {secret}\n")).unwrap();

        let code_ok = run(&[
            "--file".to_string(),
            input_file.to_string_lossy().to_string(),
            "--root".to_string(),
            dir.to_string_lossy().to_string(),
            "--site".to_string(),
            "my.example,other.example".to_string(),
            "--format".to_string(),
            "plumb".to_string(),
        ]);
        assert_eq!(code_ok, 0);

        let bad_file = dir.join("bad.txt");
        let raw_27 = ["aB3dE5fG7hJ", "9kL2mN4pQ6r", "S8tU0"].concat();
        fs::write(&bad_file, format!("key={raw_27}\n")).unwrap();
        let code_bad = run(&[
            "--file".to_string(),
            bad_file.to_string_lossy().to_string(),
            "--format".to_string(),
            "plumb".to_string(),
        ]);
        assert_eq!(code_bad, 1);

        let bogus_fmt = run(&[
            "--stdin".to_string(),
            "--format".to_string(),
            "xml".to_string(),
        ]);
        assert_eq!(bogus_fmt, 2);

        let _ = fs::remove_dir_all(&dir);
    }
}
