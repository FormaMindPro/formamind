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

struct CliArgs {
    file: Option<String>,
    stdin: bool,
    root: Option<String>,
    mode: Mode,
    help: bool,
}

fn print_usage() {
    eprintln!(
        "Usage:\n\
         \x20 forma-core scrub [--file <path> | --stdin] [--root <dir>] [--mode <secrets|clean-zone|scrub|all>]"
    );
}

fn parse_args(args: &[String]) -> Result<CliArgs, String> {
    let mut parsed = CliArgs {
        file: None,
        stdin: false,
        root: None,
        mode: Mode::All,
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
            "--mode" => {
                i += 1;
                if i >= args.len() {
                    return Err("missing value after --mode".to_string());
                }
                parsed.mode = Mode::parse(&args[i])
                    .ok_or_else(|| format!("invalid mode '{}'", args[i]))?;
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

pub fn load_known_secrets(root: &Path) -> Vec<String> {
    let env_path = root.join(".env");
    let Ok(content) = fs::read_to_string(env_path) else {
        return Vec::new();
    };
    let mut out = Vec::new();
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
        let val = strip_surrounding_quotes(body[eq_idx + 1..].trim());
        if val.len() >= MIN_ENV_SECRET_LEN && !is_trivial_env_value(val) {
            out.push(val.to_string());
        }
    }
    filter_known_secrets(&out)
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
}
