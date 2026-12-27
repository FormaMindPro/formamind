// Native PreToolUse guard module for forma-core.
// Pure ASCII, zero external crates, zero project traces.

use crate::json::{self, Json};
use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::io::{self, Read};
use std::path::{Path, PathBuf};

const FILE_TOOLS: &[&str] = &[
    "write_file",
    "edit_file",
    "replace_file_content",
    "multi_replace_file_content",
    "write_to_file",
    "write",
    "edit",
    "multiedit",
];

const READ_TOOLS: &[&str] = &["read_file", "view_file", "read"];

const SHELL_TOOLS: &[&str] = &[
    "run_command",
    "bash",
    "sh",
    "zsh",
    "dash",
    "powershell",
    "pwsh",
    "cmd",
];

const CD_VERBS: &[&str] = &["cd", "pushd", "popd", "set-location", "chdir"];

const MAX_LEX_DEPTH: usize = 6;
const MAX_TRACKED_VARS: usize = 64;
const MAX_VAR_VALUE_LEN: usize = 512;

pub const HELPER_ROLES: &[&str] = &[
    "broker",
    "archivist",
    "asset-describer",
    "plumb",
    "executor",
];

pub const EPIC5_CORE_SLOTS: &[&str] = &[
    "spec:core",
    "kit:core",
    "run:core",
    "human:human",
    "core:core",
];

const BOOKKEEPING_DIRS: &[&str] = &[
    "config",
    "cards",
    "goals",
    "experience",
    "extensions",
    "docs",
    "reference",
    "brief",
];

const PROTECTED_ROOTS: &[&str] = &[
    ".claude",
    ".agents",
    ".codex",
    ".zcode",
    ".dsh",
    ".qoder",
    ".devtool",
    ".forma",
    "manual",
    "living",
    "vars",
];

const PROTECTED_FILES: &[&str] = &[
    "agents.md",
    "claude.md",
    "project.md",
    "goal.md",
    "protected-paths.json",
    "gemini-8.md",
    "codex-8.md",
    "claude-8.md",
    "zcode-8.md",
    "dsh-8.md",
    "qoder-8.md",
];

const WRITE_LAW_FILES: &[&str] = &[
    "agents.md",
    "claude.md",
    "goal.md",
    "protected-paths.json",
];

const WRITE_VERBS: &[&str] = &[
    "rm",
    "rmdir",
    "unlink",
    "mv",
    "move",
    "cp",
    "install",
    "del",
    "erase",
    "rd",
    "ri",
    "mi",
    "remove-item",
    "move-item",
    "copy-item",
    "set-content",
    "add-content",
    "clear-content",
    "out-file",
    "new-item",
    "rename-item",
    "touch",
    "truncate",
    "tee",
];

const DELETE_VERBS: &[&str] = &[
    "rm",
    "rmdir",
    "unlink",
    "del",
    "erase",
    "rd",
    "ri",
    "remove-item",
    "mv",
    "move",
    "mi",
    "move-item",
];

const PATH_KEYS: &[&str] = &[
    "targetfile",
    "absolutepath",
    "filepath",
    "file_path",
    "targetpath",
    "path",
    "filename",
    "file",
    "fileuri",
    "uri",
];

const COMMAND_KEYS: &[&str] = &["commandline", "command_line", "command", "cmd"];

const WRITE_CONTENT_KEYS: &[&str] = &[
    "content",
    "codecontent",
    "replacement",
    "replacementcontent",
    "new_string",
    "newstring",
    "text",
    "body",
];

const EDIT_REPLACEMENT_KEYS: &[&str] = &[
    "replacement",
    "replacementcontent",
    "new_string",
    "newstring",
    "content",
];

const UNLOCK_MARKER_RELS: &[&str] = &[
    ".forma/.delete-unlock",
    ".agents/.state/.delete-unlock",
    ".claude/hooks/.delete-unlock",
    ".zcode/.state/.delete-unlock",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Dialect {
    Posix,
    PowerShell,
}

pub fn infer_dialect(tool_name: &str) -> Dialect {
    let lower = tool_name.trim().to_ascii_lowercase();
    match lower.as_str() {
        "powershell" | "pwsh" | "cmd" => Dialect::PowerShell,
        "bash" | "sh" | "zsh" | "dash" | "ksh" | "ash" => Dialect::Posix,
        _ => {
            if cfg!(windows) {
                Dialect::PowerShell
            } else {
                Dialect::Posix
            }
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Heredoc {
    pub delimiter: String,
    pub quoted: bool,
    pub strip_tabs: bool,
    pub body: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ShellSegment {
    pub raw: String,
    pub stripped: String,
    pub heredocs: Vec<Heredoc>,
    pub piped_to_next: bool,
    pub has_unresolvable_ansi_c: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Decision {
    pub allow: bool,
    pub reason: Option<String>,
}

impl Decision {
    pub fn allow() -> Self {
        Self {
            allow: true,
            reason: None,
        }
    }

    pub fn deny(reason: impl Into<String>) -> Self {
        Self {
            allow: false,
            reason: Some(reason.into()),
        }
    }

    pub fn to_json_string(&self) -> String {
        let mut map = BTreeMap::new();
        if self.allow {
            map.insert("decision".to_string(), Json::Str("allow".to_string()));
        } else {
            map.insert("decision".to_string(), Json::Str("deny".to_string()));
            if let Some(ref r) = self.reason {
                map.insert("reason".to_string(), Json::Str(r.clone()));
            }
        }
        Json::Obj(map).to_json_string()
    }
}

pub fn run(args: &[String]) -> i32 {
    let event = args.first().map(|s| s.as_str()).unwrap_or("PreToolUse");
    let mut input = String::new();
    let read_res = io::stdin().read_to_string(&mut input);

    if !event.eq_ignore_ascii_case("PreToolUse") {
        println!("{}", Decision::allow().to_json_string());
        return 0;
    }

    if let Err(err) = read_res {
        eprintln!("[forma-core guard] stdin read error: {err}");
        println!("{}", Decision::allow().to_json_string());
        return 0;
    }

    if input.trim().is_empty() {
        println!("{}", Decision::allow().to_json_string());
        return 0;
    }

    let payload = match json::parse(&input) {
        Ok(v) => v,
        Err(err) => {
            eprintln!("[forma-core guard] json parse error: {err}");
            println!("{}", Decision::allow().to_json_string());
            return 0;
        }
    };

    let root = resolve_root(&payload);
    let decision = guard_payload(&payload, &root, true);
    if !decision.allow {
        let engine = detect_event_engine(&payload);
        let guard_id = classify_guard_id(decision.reason.as_deref().unwrap_or(""));
        let card = extract_event_card(&payload, &root);
        let _ = append_guard_event(&root, &engine, guard_id, "block", card.as_deref());
    }
    println!("{}", decision.to_json_string());
    0
}

// ---- Fail-safe guard telemetry logger (safe metadata only, zero secrets) ------------------------

const GUARD_EVENTS_MAX_BYTES: u64 = 5 * 1024 * 1024;

fn unix_secs_to_iso8601(secs: u64) -> String {
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    let hour = rem / 3_600;
    let min = (rem % 3_600) / 60;
    let sec = rem % 60;

    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    format!("{year:04}-{m:02}-{d:02}T{hour:02}:{min:02}:{sec:02}Z")
}

fn current_iso8601() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    unix_secs_to_iso8601(secs)
}

fn sanitize_event_token(raw: &str, fallback: &str, max_len: usize) -> String {
    let s = raw.trim().to_ascii_lowercase();
    if s.is_empty()
        || s.len() > max_len
        || !s
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'-' | b'_' | b'.'))
    {
        return fallback.to_string();
    }
    if s.starts_with("sk-")
        || s.starts_with("sk_")
        || s.starts_with("ghp_")
        || s.starts_with("gho_")
        || s.starts_with("akia")
        || s.starts_with("aiza")
        || s.starts_with("xox")
        || s.starts_with("eyj")
        || (s.len() >= 24 && s.bytes().all(|b| b.is_ascii_hexdigit()))
    {
        return fallback.to_string();
    }
    s
}

fn sanitize_event_card(raw: &str) -> Option<String> {
    let s = raw.trim();
    if s.len() < 6 {
        return None;
    }
    let (prefix, digits) = s.split_at(5);
    if !prefix.eq_ignore_ascii_case("card-") {
        return None;
    }
    if digits.is_empty() || digits.len() > 8 || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    Some(format!("card-{digits}"))
}

fn detect_event_engine(payload: &Json) -> String {
    if let Some(e) = payload.get("engine").and_then(|v| v.as_str()) {
        return sanitize_event_token(e, "unknown", 32);
    }
    "forma-core".to_string()
}

fn classify_guard_id(reason: &str) -> &'static str {
    let lower = reason.to_ascii_lowercase();
    if lower.starts_with("lab-gate") {
        "lab-gate"
    } else if lower.contains("write law") {
        "write-law"
    } else if lower.contains("detected ") && lower.contains("credential") {
        "secret-scan"
    } else if lower.contains("clean card") {
        "run-clean-card"
    } else if lower.contains("run confirms nothing")
        || lower.contains("run does not write cards")
        || lower.contains("card material")
    {
        "run-boundary"
    } else if lower.contains("kit does not edit product") || lower.contains("kit in epic 3") {
        "kit-scope"
    } else if lower.starts_with("core audits cycle") {
        "core-scope"
    } else if lower.starts_with("helper (") {
        "helper-scope"
    } else if lower.starts_with("executor (") {
        "verifier-scope"
    } else if lower.starts_with("hygiene barrier") {
        "hygiene-write"
    } else if lower.contains("delete")
        || lower.contains("protected")
        || lower.contains("recursive")
        || lower.contains("git clean")
        || lower.contains("ansi-c")
    {
        "guard-delete"
    } else {
        "guard"
    }
}

fn extract_event_card(payload: &Json, root: &Path) -> Option<String> {
    if let Some(c) = payload
        .get("card")
        .or_else(|| payload.get("card_id"))
        .or_else(|| payload.get("cardId"))
        .and_then(|v| v.as_str())
        .and_then(sanitize_event_card)
    {
        return Some(c);
    }
    let (_, args) = normalize_call(payload);
    let target = arg_by_keys(args, PATH_KEYS);
    if !target.is_empty() {
        let rel = rel_of(&target, root);
        return extract_card_id_from_feature_file(&rel);
    }
    None
}

fn append_guard_event(
    root: &Path,
    engine: &str,
    guard_id: &str,
    action: &str,
    card: Option<&str>,
) -> io::Result<()> {
    use std::io::Write;

    let safe_engine = sanitize_event_token(engine, "unknown", 32);
    let safe_guard = sanitize_event_token(guard_id, "guard", 48);
    let safe_action = match action.trim().to_ascii_lowercase().as_str() {
        "block" => "block",
        "deny" => "deny",
        "warn" => "warn",
        "allow" => "allow",
        _ => "unknown",
    };
    let safe_card = card.and_then(sanitize_event_card);
    let ts = current_iso8601();

    let dir = root.join(".forma").join("living");
    fs::create_dir_all(&dir)?;
    let events_path = dir.join("guard-events.jsonl");
    if let Ok(meta) = fs::metadata(&events_path) {
        if meta.len() > GUARD_EVENTS_MAX_BYTES {
            let rotated = dir.join("guard-events.jsonl.1");
            let _ = fs::remove_file(&rotated);
            let _ = fs::rename(&events_path, &rotated);
        }
    }

    let mut line = String::with_capacity(128);
    line.push_str("{\"ts\":");
    json::write_escaped_str(&ts, &mut line);
    line.push_str(",\"engine\":");
    json::write_escaped_str(&safe_engine, &mut line);
    line.push_str(",\"guard_id\":");
    json::write_escaped_str(&safe_guard, &mut line);
    line.push_str(",\"action\":");
    json::write_escaped_str(safe_action, &mut line);
    line.push_str(",\"card\":");
    match safe_card {
        Some(ref c) => json::write_escaped_str(c, &mut line),
        None => line.push_str("null"),
    }
    line.push_str("}\n");

    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&events_path)?;
    file.write_all(line.as_bytes())
}

// ---- Quote-aware Bash + PowerShell shell lexer --------------------------------------------------

fn is_unquoted_escapable(ch: char) -> bool {
    matches!(ch, '"' | '\'' | '>' | '`' | ';' | '|' | '&' | '$' | '(' | ')' | '{' | '}')
}

fn is_dq_escape(ch: char, next: Option<char>, in_backtick: bool, dialect: Dialect) -> bool {
    if ch == '\\' {
        return match dialect {
            Dialect::Posix => matches!(next, Some('"' | '\\' | '`' | '$')),
            Dialect::PowerShell => matches!(next, Some('"' | '\\' | '`')),
        };
    }
    if dialect == Dialect::PowerShell && ch == '`' && !in_backtick {
        return matches!(next, Some('"' | '`' | '$'));
    }
    false
}

/// Decode a POSIX ANSI-C `$'...'` string starting at `start_dollar` (where `chars[start_dollar] == '$'`).
/// Returns `(decoded, next_char_index, has_unresolvable_escape)`.
fn decode_ansi_c(chars: &[char], start_dollar: usize) -> (String, usize, bool) {
    let mut out = String::new();
    let mut i = start_dollar + 2;
    let mut unresolvable = false;
    while i < chars.len() {
        let ch = chars[i];
        if ch == '\'' {
            return (out, i + 1, unresolvable);
        }
        if ch != '\\' {
            out.push(ch);
            i += 1;
            continue;
        }
        i += 1;
        if i >= chars.len() {
            return (out, chars.len(), true);
        }
        let esc = chars[i];
        match esc {
            'n' => {
                out.push('\n');
                i += 1;
            }
            't' => {
                out.push('\t');
                i += 1;
            }
            'r' => {
                out.push('\r');
                i += 1;
            }
            'a' => {
                out.push('\x07');
                i += 1;
            }
            'b' => {
                out.push('\x08');
                i += 1;
            }
            'e' | 'E' => {
                out.push('\x1b');
                i += 1;
            }
            'f' => {
                out.push('\x0c');
                i += 1;
            }
            'v' => {
                out.push('\x0b');
                i += 1;
            }
            '\\' | '\'' | '"' | '?' => {
                out.push(esc);
                i += 1;
            }
            'x' => {
                i += 1;
                let mut val: u32 = 0;
                let mut count = 0;
                while count < 2 && i < chars.len() {
                    if let Some(d) = chars[i].to_digit(16) {
                        val = val * 16 + d;
                        i += 1;
                        count += 1;
                    } else {
                        break;
                    }
                }
                if count == 0 {
                    unresolvable = true;
                    out.push('\\');
                    out.push('x');
                } else if let Some(c) = char::from_u32(val) {
                    out.push(c);
                } else {
                    unresolvable = true;
                }
            }
            'u' | 'U' => {
                let max_digits = if esc == 'u' { 4 } else { 8 };
                i += 1;
                let mut val: u32 = 0;
                let mut count = 0;
                while count < max_digits && i < chars.len() {
                    if let Some(d) = chars[i].to_digit(16) {
                        val = val * 16 + d;
                        i += 1;
                        count += 1;
                    } else {
                        break;
                    }
                }
                if count == 0 {
                    unresolvable = true;
                    out.push('\\');
                    out.push(esc);
                } else if let Some(c) = char::from_u32(val) {
                    out.push(c);
                } else {
                    unresolvable = true;
                }
            }
            '0'..='7' => {
                // Support both standard POSIX \NNN (1-3 octal digits) and \0NNN (leading 0 + 3 octal digits).
                if esc == '0'
                    && i + 3 < chars.len()
                    && chars[i + 1..i + 4].iter().all(|c| matches!(c, '0'..='7'))
                {
                    let d1 = chars[i + 1].to_digit(8).unwrap_or(0);
                    let d2 = chars[i + 2].to_digit(8).unwrap_or(0);
                    let d3 = chars[i + 3].to_digit(8).unwrap_or(0);
                    let three_after_zero = d1 * 64 + d2 * 8 + d3;
                    if three_after_zero <= 0o377 {
                        if let Some(c) = char::from_u32(three_after_zero) {
                            out.push(c);
                        }
                        i += 4;
                        continue;
                    }
                }
                let mut val: u32 = 0;
                let mut count = 0;
                while count < 3 && i < chars.len() {
                    if matches!(chars[i], '0'..='7') {
                        val = val * 8 + chars[i].to_digit(8).unwrap_or(0);
                        i += 1;
                        count += 1;
                    } else {
                        break;
                    }
                }
                if let Some(c) = char::from_u32(val.min(0xff)) {
                    out.push(c);
                }
            }
            'c' => {
                i += 1;
                if i < chars.len() {
                    let c = chars[i] as u32;
                    out.push(char::from_u32(c & 0x1f).unwrap_or('\0'));
                    i += 1;
                } else {
                    unresolvable = true;
                }
            }
            _ => {
                unresolvable = true;
                out.push('\\');
                out.push(esc);
                i += 1;
            }
        }
    }
    (out, chars.len(), true)
}

/// Replace `$'...'` ANSI-C strings with single-quoted decoded content so raw path/pattern scans
/// inspect decoded filenames (while marking unresolvable sequences).
fn decode_ansi_c_in_raw(raw: &str) -> (String, bool) {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = String::with_capacity(raw.len());
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut any_unresolvable = false;
    let mut i = 0;
    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if ch == '\\' {
                    if let Some(nxt) = next {
                        out.push(ch);
                        out.push(nxt);
                        i += 2;
                        continue;
                    }
                }
                if ch == '$' && next == Some('\'') {
                    let (decoded, next_i, unres) = decode_ansi_c(&chars, i);
                    any_unresolvable |= unres;
                    out.push('\'');
                    for dc in decoded.chars() {
                        if dc == '\'' {
                            out.push_str("''");
                        } else {
                            out.push(dc);
                        }
                    }
                    out.push('\'');
                    i = next_i;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                }
                out.push(ch);
            }
            Some('\'') => {
                out.push(ch);
                if ch == '\'' {
                    quote = None;
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, Dialect::Posix) {
                    out.push(ch);
                    out.push(next.unwrap());
                    i += 2;
                    continue;
                }
                if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
                out.push(ch);
            }
        }
        i += 1;
    }
    (out, any_unresolvable)
}

pub fn strip_quoted_for_dialect(cmd: &str, dialect: Dialect) -> String {
    let chars: Vec<char> = cmd.chars().collect();
    let mut out = String::with_capacity(cmd.len());
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut i = 0;
    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`'))
                    && next.is_some_and(is_unquoted_escapable)
                {
                    out.push(' ');
                    out.push(' ');
                    i += 2;
                    continue;
                }
                if ch == '$' && next == Some('\'') {
                    let (_, next_i, _) = decode_ansi_c(&chars, i);
                    out.push_str("''");
                    i = next_i;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                    out.push(ch);
                } else {
                    out.push(ch);
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        i += 2;
                        continue;
                    }
                    quote = None;
                    out.push(ch);
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    i += 2;
                    continue;
                }
                if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                    out.push(ch);
                }
            }
        }
        i += 1;
    }
    out
}

/// Strip characters inside single ('...') and double ("...") quotes while preserving
/// outer quote delimiters ("" or ''). Supports PowerShell doubled '' inside single quotes,
/// backslash escapes (\") and PowerShell backtick escapes (`") inside double quotes,
/// JS template backticks inside double quotes without inverting trailing quotes,
/// and leaves backslashes inside single quotes literal so Windows paths like 'D:\dir\' close.
pub fn strip_quoted(cmd: &str) -> String {
    strip_quoted_for_dialect(cmd, Dialect::PowerShell)
}

#[derive(Debug, Clone)]
struct PendingHeredoc {
    seg_idx: usize,
    delimiter: String,
    quoted: bool,
    strip_tabs: bool,
}

fn parse_heredoc_op(chars: &[char], lt_idx: usize) -> Option<(PendingHeredoc, usize)> {
    // Must be `<<` (not `<<<`).
    if chars.get(lt_idx) != Some(&'<')
        || chars.get(lt_idx + 1) != Some(&'<')
        || chars.get(lt_idx + 2) == Some(&'<')
    {
        return None;
    }
    let mut k = lt_idx + 2;
    let strip_tabs = if chars.get(k) == Some(&'-') {
        k += 1;
        true
    } else {
        false
    };
    while k < chars.len() && matches!(chars[k], ' ' | '\t') {
        k += 1;
    }
    if k >= chars.len() {
        return None;
    }
    let mut delim = String::new();
    let mut quoted = false;
    let first = chars[k];
    if first == '\'' || first == '"' {
        quoted = true;
        k += 1;
        while k < chars.len() && chars[k] != first {
            if chars[k] == '\n' || chars[k] == '\r' {
                return None;
            }
            delim.push(chars[k]);
            k += 1;
        }
        if k < chars.len() && chars[k] == first {
            k += 1;
        }
    } else {
        while k < chars.len() {
            let c = chars[k];
            if c.is_whitespace() || matches!(c, ';' | '|' | '&' | '<' | '>' | '(' | ')' | '{' | '}') {
                break;
            }
            if c == '\\' && k + 1 < chars.len() {
                quoted = true;
                k += 1;
                delim.push(chars[k]);
                k += 1;
                continue;
            }
            delim.push(c);
            k += 1;
        }
    }
    if delim.is_empty() {
        return None;
    }
    Some((
        PendingHeredoc {
            seg_idx: 0,
            delimiter: delim,
            quoted,
            strip_tabs,
        },
        k,
    ))
}

fn consume_heredoc_bodies(
    chars: &[char],
    start_char: usize,
    pending: &mut Vec<PendingHeredoc>,
    segments: &mut [ShellSegment],
) -> usize {
    let mut i = start_char;
    for ph in pending.drain(..) {
        let mut body = String::new();
        while i < chars.len() {
            let line_start = i;
            while i < chars.len() && chars[i] != '\n' {
                i += 1;
            }
            let mut line_end = i;
            if line_end > line_start && chars[line_end - 1] == '\r' {
                line_end -= 1;
            }
            let line: String = chars[line_start..line_end].iter().collect();
            if i < chars.len() && chars[i] == '\n' {
                i += 1;
            }
            let cmp_line = if ph.strip_tabs {
                line.trim_start_matches('\t')
            } else {
                line.as_str()
            };
            if cmp_line == ph.delimiter {
                break;
            }
            body.push_str(&line);
            body.push('\n');
        }
        if let Some(seg) = segments.get_mut(ph.seg_idx) {
            seg.heredocs.push(Heredoc {
                delimiter: ph.delimiter,
                quoted: ph.quoted,
                strip_tabs: ph.strip_tabs,
                body,
            });
        }
    }
    i
}

fn is_brace_group_open(chars: &[char], idx: usize) -> bool {
    let prev_ok = idx == 0
        || chars[idx - 1].is_whitespace()
        || matches!(chars[idx - 1], ';' | '|' | '&' | '(' | '{' | '\n' | '\r');
    let next_ok = chars
        .get(idx + 1)
        .is_some_and(|c| c.is_whitespace() || matches!(c, '\n' | '\r'));
    prev_ok && next_ok
}

fn is_brace_group_close(chars: &[char], idx: usize) -> bool {
    let prev_ok = idx > 0
        && (chars[idx - 1].is_whitespace() || matches!(chars[idx - 1], ';' | '\n' | '\r'));
    let next_ok = chars.get(idx + 1).is_none_or(|c| {
        c.is_whitespace() || matches!(c, ';' | '|' | '&' | ')' | '}' | '\n' | '\r')
    });
    prev_ok && next_ok
}

pub fn split_segments_with_dialect(cmd: &str, dialect: Dialect) -> Vec<ShellSegment> {
    if cmd.is_empty() {
        return Vec::new();
    }
    let chars: Vec<char> = cmd.chars().collect();
    let mut byte_offsets: Vec<usize> = Vec::with_capacity(chars.len() + 1);
    for (idx, _) in cmd.char_indices() {
        byte_offsets.push(idx);
    }
    byte_offsets.push(cmd.len());

    let mut segments = Vec::new();
    let mut raw_start_char = 0usize;
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut posix_bt = false;
    let mut paren_depth = 0usize;
    let mut brace_depth = 0usize;
    let mut pending_heredocs: Vec<PendingHeredoc> = Vec::new();
    let mut i = 0usize;

    let push_seg = |start_c: usize,
                    end_c: usize,
                    piped_to_next: bool,
                    out: &mut Vec<ShellSegment>|
     -> usize {
        let raw = &cmd[byte_offsets[start_c]..byte_offsets[end_c]];
        if !raw.trim().is_empty() {
            let (_, unres) = decode_ansi_c_in_raw(raw);
            out.push(ShellSegment {
                raw: raw.to_string(),
                stripped: strip_quoted_for_dialect(raw, dialect),
                heredocs: Vec::new(),
                piped_to_next,
                has_unresolvable_ansi_c: unres,
            });
            out.len() - 1
        } else {
            out.len()
        }
    };

    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        if posix_bt {
            if ch == '\\' && next.is_some() {
                i += 2;
                continue;
            }
            if ch == '`' {
                posix_bt = false;
            }
            i += 1;
            continue;
        }
        match quote {
            None => {
                if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`'))
                    && next.is_some_and(is_unquoted_escapable)
                {
                    i += 2;
                    continue;
                }
                if ch == '$' && next == Some('\'') {
                    let (_, next_i, _) = decode_ansi_c(&chars, i);
                    i = next_i;
                    continue;
                }
                if dialect == Dialect::Posix && ch == '`' {
                    posix_bt = true;
                    i += 1;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                } else if ch == '(' {
                    paren_depth += 1;
                } else if ch == ')' {
                    paren_depth = paren_depth.saturating_sub(1);
                } else if ch == '{' && is_brace_group_open(&chars, i) {
                    brace_depth += 1;
                } else if ch == '}' && brace_depth > 0 && is_brace_group_close(&chars, i) {
                    brace_depth -= 1;
                } else if paren_depth == 0 && brace_depth == 0 && ch == '<' && next == Some('<') {
                    if let Some((mut ph, next_k)) = parse_heredoc_op(&chars, i) {
                        ph.seg_idx = segments.len();
                        pending_heredocs.push(ph);
                        i = next_k;
                        continue;
                    }
                } else if paren_depth == 0 && brace_depth == 0 {
                    if ch == ';' {
                        push_seg(raw_start_char, i, false, &mut segments);
                        raw_start_char = i + 1;
                    } else if ch == '\n' || ch == '\r' {
                        push_seg(raw_start_char, i, false, &mut segments);
                        let after_nl = if ch == '\r' && next == Some('\n') {
                            i + 2
                        } else {
                            i + 1
                        };
                        if !pending_heredocs.is_empty() {
                            let resumed = consume_heredoc_bodies(
                                &chars,
                                after_nl,
                                &mut pending_heredocs,
                                &mut segments,
                            );
                            raw_start_char = resumed;
                            i = resumed;
                            continue;
                        }
                        raw_start_char = after_nl;
                        i = after_nl;
                        continue;
                    } else if ch == '&' && next == Some('&') {
                        push_seg(raw_start_char, i, false, &mut segments);
                        i += 1;
                        raw_start_char = i + 1;
                    } else if ch == '|' {
                        if i > 0 && chars[i - 1] == '>' && next != Some('|') {
                            i += 1;
                            continue;
                        }
                        let is_pipe = next != Some('|');
                        push_seg(raw_start_char, i, is_pipe, &mut segments);
                        if !is_pipe {
                            i += 1;
                        }
                        raw_start_char = i + 1;
                    }
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        i += 1;
                    } else {
                        quote = None;
                    }
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    i += 1;
                } else if dialect == Dialect::Posix && ch == '`' {
                    posix_bt = true;
                } else if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
            }
        }
        i += 1;
    }
    push_seg(raw_start_char, chars.len(), false, &mut segments);
    segments
}

/// Split a shell command into segments on unquoted &&, ||, ;, |, and newlines.
/// Preserves noclobber redirection (>|) without splitting.
pub fn split_segments(cmd: &str) -> Vec<ShellSegment> {
    split_segments_with_dialect(cmd, Dialect::PowerShell)
}

fn has_stripped_redirection(stripped: &str) -> bool {
    let chars: Vec<char> = stripped.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '>' {
            // Arrow operators ('=>' and '->') are never file redirections.
            if i > 0 && matches!(chars[i - 1], '=' | '-') {
                i += 1;
                continue;
            }
            // Skip fd duplication/close such as 2>&1, 1>&2, >&2, >&-.
            if chars.get(i + 1) == Some(&'&')
                && chars
                    .get(i + 2)
                    .is_some_and(|c| c.is_ascii_digit() || *c == '-')
            {
                i += 3;
                continue;
            }
            let mut j = i + 1;
            if chars.get(j) == Some(&'>') {
                j += 1;
            }
            // Ignore triple-or-more '>' operators.
            if chars.get(j) == Some(&'>') {
                while j < chars.len() && chars[j] == '>' {
                    j += 1;
                }
                i = j;
                continue;
            }
            if chars.get(j) == Some(&'|') {
                j += 1;
            }
            while j < chars.len() && matches!(chars[j], ' ' | '\t') {
                j += 1;
            }
            if let Some(&target) = chars.get(j) {
                if !matches!(target, '&' | ';' | '|' | '<' | '>' | '=' | '\n' | '\r') {
                    return true;
                }
            }
            i = j;
            continue;
        }
        i += 1;
    }
    false
}

/// Detect real unquoted shell redirections (>, >>, >|, 1>, 2>, *>, &>), ignoring
/// fd duplications (2>&1) and quoted strings containing '->' or '>'.
pub fn has_unquoted_redirection(seg: &str) -> bool {
    has_stripped_redirection(&strip_quoted(seg))
}

fn tokenize_words_with_meta(seg: &str, dialect: Dialect) -> (Vec<String>, Vec<bool>) {
    let chars: Vec<char> = seg.chars().collect();
    let mut words = Vec::new();
    let mut unres_flags = Vec::new();
    let mut cur = String::new();
    let mut cur_unres = false;
    let mut in_word = false;
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut i = 0;

    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if ch.is_whitespace() || matches!(ch, '(' | ')' | '{' | '}') {
                    if in_word {
                        words.push(std::mem::take(&mut cur));
                        unres_flags.push(cur_unres);
                        cur_unres = false;
                        in_word = false;
                    }
                } else if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`'))
                    && next.is_some_and(is_unquoted_escapable)
                {
                    in_word = true;
                    cur.push(next.unwrap());
                    i += 1;
                } else if ch == '$' && next == Some('\'') {
                    let (decoded, next_i, unres) = decode_ansi_c(&chars, i);
                    in_word = true;
                    cur.push_str(&decoded);
                    cur_unres |= unres;
                    i = next_i;
                    continue;
                } else if ch == '"' || ch == '\'' {
                    in_word = true;
                    quote = Some(ch);
                    in_backtick = false;
                } else {
                    in_word = true;
                    cur.push(ch);
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        cur.push('\'');
                        i += 1;
                    } else {
                        quote = None;
                    }
                } else {
                    cur.push(ch);
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    cur.push(next.unwrap());
                    i += 1;
                } else if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                    cur.push(ch);
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                } else {
                    cur.push(ch);
                }
            }
        }
        i += 1;
    }
    if in_word {
        words.push(cur);
        unres_flags.push(cur_unres);
    }
    (words, unres_flags)
}


fn is_env_assignment(word: &str) -> bool {
    let Some(eq_idx) = word.find('=') else {
        return false;
    };
    if eq_idx == 0 {
        return false;
    }
    let name = &word[..eq_idx];
    let mut chars = name.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    if !(first.is_ascii_alphabetic() || first == '_') {
        return false;
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn is_timeout_value(word: &str) -> bool {
    if word.is_empty() {
        return false;
    }
    let trimmed = word.trim_end_matches(['s', 'm', 'h', 'd']);
    if trimmed.is_empty() {
        return false;
    }
    let mut seen_dot = false;
    trimmed.chars().all(|c| {
        if c == '.' && !seen_dot {
            seen_dot = true;
            true
        } else {
            c.is_ascii_digit()
        }
    })
}

fn command_index(words: &[String]) -> Option<usize> {
    let mut idx = 0;
    while idx < words.len() {
        let w = words[idx].as_str();
        let lower = w.to_ascii_lowercase();
        if is_env_assignment(w)
            || matches!(
                lower.as_str(),
                "sudo" | "command" | "builtin" | "exec" | "nohup" | "npx" | "call" | "&"
            )
        {
            idx += 1;
            continue;
        }
        if lower == "env" {
            // Preserve `env -S` / `env --split-string` at command position so wrapper unwrapping sees it.
            let next_is_split = words.get(idx + 1).is_some_and(|f| {
                f == "-S"
                    || f.starts_with("-S")
                    || f == "--split-string"
                    || f.starts_with("--split-string=")
                    || is_short_flag_containing(f, 'S')
            });
            if next_is_split {
                return Some(idx);
            }
            idx += 1;
            while idx < words.len() && words[idx].starts_with('-') {
                let flag = words[idx].as_str();
                idx += 1;
                if matches!(flag, "-u" | "--unset" | "-C" | "--chdir") && idx < words.len() {
                    idx += 1;
                }
            }
            continue;
        }
        if lower == "timeout" {
            idx += 1;
            while idx < words.len() && words[idx].starts_with('-') {
                idx += 1;
            }
            if idx < words.len() && is_timeout_value(&words[idx]) {
                idx += 1;
            }
            continue;
        }
        return Some(idx);
    }
    None
}

fn normalize_command_name(raw_cmd: &str) -> String {
    let base = raw_cmd.rsplit(['/', '\\']).next().unwrap_or(raw_cmd);
    let lower = base.to_ascii_lowercase();
    for ext in [".exe", ".cmd", ".ps1", ".bat"] {
        if let Some(stem) = lower.strip_suffix(ext) {
            return stem.to_string();
        }
    }
    lower
}

fn is_short_flag_containing(tok: &str, needle: char) -> bool {
    let Some(rest) = tok.strip_prefix('-') else {
        return false;
    };
    if rest.is_empty() || rest.starts_with('-') {
        return false;
    }
    rest.chars().all(|c| c.is_ascii_alphabetic()) && rest.contains(needle)
}

fn has_inplace_flag(args: &[String], skip_after: &[&str]) -> bool {
    let mut i = 0;
    while i < args.len() {
        let a = args[i].as_str();
        if a == "--" {
            break;
        }
        if skip_after.contains(&a) {
            i += 2;
            continue;
        }
        if a == "-i"
            || a.starts_with("-i")
            || a == "--in-place"
            || a.starts_with("--in-place=")
            || is_short_flag_containing(a, 'i')
        {
            return true;
        }
        i += 1;
    }
    false
}

const EVAL_WRITE_MARKERS: &[&str] = &[
    "writeFile",
    "appendFile",
    "createWriteStream",
    "rmSync",
    "rmdir",
    "unlink",
    "rename",
    "copyFile",
    "mkdir",
    "chmod",
    "truncate",
    "promises.write",
    "promises.rm",
    "write_text",
    "write_bytes",
    "shutil.",
    "os.remove",
    "os.unlink",
    "os.rename",
];

fn extract_node_eval_scripts(args: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    let mut i = 0;
    while i < args.len() {
        let s = args[i].as_str();
        if s == "--" {
            break;
        }
        if s == "-e" || s == "--eval" || is_short_flag_containing(s, 'e') {
            if let Some(code) = args.get(i + 1) {
                out.push(code.clone());
                i += 2;
                continue;
            }
        } else if let Some(code) = s.strip_prefix("--eval=") {
            out.push(code.to_string());
        }
        i += 1;
    }
    out
}

fn extract_python_eval_scripts(args: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    let mut i = 0;
    while i < args.len() {
        let s = args[i].as_str();
        if s == "--" {
            break;
        }
        if s == "-c" {
            if let Some(code) = args.get(i + 1) {
                out.push(code.clone());
                i += 2;
                continue;
            }
        } else if let Some(code) = s.strip_prefix("-c") {
            if !code.is_empty() {
                out.push(code.to_string());
            }
        }
        i += 1;
    }
    out
}

fn split_top_level_call_args(inner: &str) -> Vec<String> {
    let mut args = Vec::new();
    let mut cur = String::new();
    let mut depth = 0usize;
    let mut quote: Option<char> = None;
    let mut escaped = false;
    for ch in inner.chars() {
        if let Some(q) = quote {
            cur.push(ch);
            if escaped {
                escaped = false;
            } else if ch == '\\' {
                escaped = true;
            } else if ch == q {
                quote = None;
            }
            continue;
        }
        match ch {
            '\'' | '"' => {
                quote = Some(ch);
                cur.push(ch);
            }
            '(' | '[' | '{' => {
                depth += 1;
                cur.push(ch);
            }
            ')' | ']' | '}' => {
                depth = depth.saturating_sub(1);
                cur.push(ch);
            }
            ',' if depth == 0 => {
                args.push(std::mem::take(&mut cur));
            }
            _ => cur.push(ch),
        }
    }
    args.push(cur);
    args
}

fn is_write_open_mode_expr(expr: &str) -> bool {
    let t = expr.trim();
    let b = t.as_bytes();
    if b.len() >= 2 && ((b[0] == b'\'' && b[b.len() - 1] == b'\'') || (b[0] == b'"' && b[b.len() - 1] == b'"')) {
        let mode = &t[1..t.len() - 1];
        return matches!(mode.as_bytes().first(), Some(b'w' | b'a' | b'x')) || mode.contains('+');
    }
    false
}

fn has_python_open_write_mode(script: &str) -> bool {
    let bytes = script.as_bytes();
    let mut from = 0;
    while let Some(pos) = script[from..].find("open(") {
        let abs = from + pos;
        let before_ok = abs == 0 || !is_word_byte(bytes[abs - 1]);
        if before_ok {
            let args_start = abs + "open(".len();
            let mut depth = 1usize;
            let mut quote: Option<u8> = None;
            let mut escaped = false;
            let mut p = args_start;
            while p < bytes.len() && depth > 0 {
                let b = bytes[p];
                if let Some(q) = quote {
                    if escaped {
                        escaped = false;
                    } else if b == b'\\' {
                        escaped = true;
                    } else if b == q {
                        quote = None;
                    }
                } else if b == b'\'' || b == b'"' {
                    quote = Some(b);
                } else if b == b'(' {
                    depth += 1;
                } else if b == b')' {
                    depth -= 1;
                    if depth == 0 {
                        break;
                    }
                }
                p += 1;
            }
            if depth == 0 {
                let inner = &script[args_start..p];
                let call_args = split_top_level_call_args(inner);
                if let Some(second) = call_args.get(1) {
                    let s = second.trim();
                    if !s.contains('=') && is_write_open_mode_expr(s) {
                        return true;
                    }
                }
                for arg in &call_args {
                    if let Some((k, v)) = arg.split_once('=') {
                        if k.trim() == "mode" && is_write_open_mode_expr(v) {
                            return true;
                        }
                    }
                }
            }
        }
        from = abs + 1;
    }
    false
}

fn script_has_write_markers(script: &str) -> bool {
    EVAL_WRITE_MARKERS.iter().any(|m| script.contains(m)) || has_python_open_write_mode(script)
}

fn is_python_cmd(cmd: &str) -> bool {
    if cmd == "python" || cmd == "py" {
        return true;
    }
    let Some(rest) = cmd.strip_prefix("python") else {
        return false;
    };
    !rest.is_empty() && rest.chars().all(|c| c.is_ascii_digit() || c == '.')
}

fn is_shell_interpreter(cmd: &str) -> Option<Dialect> {
    match cmd {
        "bash" | "sh" | "zsh" | "dash" | "ksh" | "ash" => Some(Dialect::Posix),
        "powershell" | "pwsh" | "cmd" => Some(Dialect::PowerShell),
        _ => None,
    }
}

fn is_script_interpreter(cmd: &str) -> bool {
    matches!(cmd, "node" | "nodejs" | "bun" | "perl") || is_python_cmd(cmd)
}

const EVAL_DESTRUCTIVE_MARKERS: &[&str] = &[
    "rmSync",
    "rmdirSync",
    "rmdir",
    "unlinkSync",
    "unlink",
    "renameSync",
    "rename",
    "fs.rm",
    "promises.rm",
    "shutil.rmtree",
    "shutil.move",
    "os.remove",
    "os.unlink",
    "os.rename",
];

fn eval_script_destructive_target(script: &str, root: &Path) -> Option<String> {
    if !EVAL_DESTRUCTIVE_MARKERS.iter().any(|m| script.contains(m)) {
        return None;
    }
    for tok in script.split(|c: char| {
        c.is_whitespace() || matches!(c, '"' | '\'' | '`' | '(' | ')' | ',' | ';' | '{' | '}')
    }) {
        if tok.is_empty() || tok.starts_with('-') {
            continue;
        }
        if is_protected_path(tok, root) {
            return Some(rel_of(tok, root));
        }
    }
    None
}

fn check_eval_destructive(words: &[String], heredocs: &[Heredoc], root: &Path) -> Option<String> {
    let idx = command_index(words)?;
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];
    let mut scripts = Vec::new();
    if matches!(cmd.as_str(), "node" | "nodejs" | "bun") {
        scripts.extend(extract_node_eval_scripts(args));
    } else if is_python_cmd(&cmd) {
        scripts.extend(extract_python_eval_scripts(args));
    } else if cmd == "perl" {
        for i in 0..args.len() {
            if (args[i] == "-e" || args[i] == "-E") && i + 1 < args.len() {
                scripts.push(args[i + 1].clone());
            }
        }
    }
    if is_script_interpreter(&cmd) {
        for h in heredocs {
            scripts.push(h.body.clone());
        }
    }
    for s in scripts {
        if let Some(hit) = eval_script_destructive_target(&s, root) {
            return Some(hit);
        }
    }
    None
}

fn is_write_verb_at_cmd_pos_with_heredocs(words: &[String], heredocs: &[Heredoc]) -> bool {
    let Some(idx) = command_index(words) else {
        return false;
    };
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];
    if WRITE_VERBS.contains(&cmd.as_str()) {
        return true;
    }
    let has_inline_write = match cmd.as_str() {
        "sed" => has_inplace_flag(args, &["-e", "-f", "--expression", "--file"]),
        "perl" => {
            has_inplace_flag(args, &["-e", "-E"])
                || args
                    .windows(2)
                    .any(|w| (w[0] == "-e" || w[0] == "-E") && script_has_write_markers(&w[1]))
        }
        "node" | "nodejs" | "bun" => extract_node_eval_scripts(args)
            .iter()
            .any(|s| script_has_write_markers(s)),
        c if is_python_cmd(c) => extract_python_eval_scripts(args)
            .iter()
            .any(|s| script_has_write_markers(s)),
        _ => false,
    };
    if has_inline_write {
        return true;
    }
    if is_script_interpreter(&cmd) && heredocs.iter().any(|h| script_has_write_markers(&h.body)) {
        return true;
    }
    false
}

fn is_write_segment_parsed(seg: &ShellSegment, dialect: Dialect) -> bool {
    if has_stripped_redirection(&seg.stripped) {
        return true;
    }
    let (words, _) = tokenize_words_with_meta(&seg.raw, dialect);
    is_write_verb_at_cmd_pos_with_heredocs(&words, &seg.heredocs)
}

/// Detect whether a shell segment performs a file write via unquoted redirection
/// or a write verb at command position.
pub fn is_write_segment(seg: &str) -> bool {
    let parsed = ShellSegment {
        raw: seg.to_string(),
        stripped: strip_quoted(seg),
        heredocs: Vec::new(),
        piped_to_next: false,
        has_unresolvable_ansi_c: false,
    };
    is_write_segment_parsed(&parsed, Dialect::PowerShell)
}

#[derive(Debug, Clone)]
struct Subcommand {
    code: String,
    dialect: Dialect,
    in_subshell: bool,
}

fn raw_after_flag(seg_raw: &str, flag_lower: &str) -> Option<String> {
    let lower = seg_raw.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let flag_bytes = flag_lower.as_bytes();
    let mut from = 0;
    while let Some(pos) = lower[from..].find(flag_lower) {
        let abs = from + pos;
        let end = abs + flag_bytes.len();
        let before_ok = abs == 0 || bytes[abs - 1].is_ascii_whitespace();
        let after_ok = end < bytes.len() && bytes[end].is_ascii_whitespace();
        if before_ok && after_ok {
            return Some(seg_raw[end..].trim_start().to_string());
        }
        from = abs + 1;
    }
    None
}

fn unwrap_wrapper_commands(seg_raw: &str, words: &[String], dialect: Dialect) -> Vec<Subcommand> {
    let mut out = Vec::new();
    let Some(idx) = command_index(words) else {
        return out;
    };
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];
    match cmd.as_str() {
        "bash" | "sh" | "zsh" | "dash" | "ksh" | "ash" => {
            for i in 0..args.len() {
                if args[i] == "-c" || is_short_flag_containing(&args[i], 'c') {
                    if let Some(code) = args.get(i + 1) {
                        out.push(Subcommand {
                            code: code.clone(),
                            dialect: Dialect::Posix,
                            in_subshell: true,
                        });
                        break;
                    }
                }
            }
        }
        "powershell" | "pwsh" => {
            for i in 0..args.len() {
                let lower = args[i].to_ascii_lowercase();
                if lower == "-command" || lower == "-c" {
                    let rest = &args[i + 1..];
                    if rest.len() == 1 {
                        out.push(Subcommand {
                            code: rest[0].clone(),
                            dialect: Dialect::PowerShell,
                            in_subshell: true,
                        });
                    } else if !rest.is_empty() {
                        if let Some(code) = raw_after_flag(seg_raw, &lower) {
                            out.push(Subcommand {
                                code,
                                dialect: Dialect::PowerShell,
                                in_subshell: true,
                            });
                        }
                    }
                    break;
                }
            }
        }
        "cmd" => {
            for i in 0..args.len() {
                let lower = args[i].to_ascii_lowercase();
                if lower == "/c" || lower == "/k" {
                    let rest = &args[i + 1..];
                    if rest.len() == 1 {
                        out.push(Subcommand {
                            code: rest[0].clone(),
                            dialect: Dialect::PowerShell,
                            in_subshell: true,
                        });
                    } else if !rest.is_empty() {
                        if let Some(code) = raw_after_flag(seg_raw, &lower) {
                            out.push(Subcommand {
                                code,
                                dialect: Dialect::PowerShell,
                                in_subshell: true,
                            });
                        }
                    }
                    break;
                }
            }
        }
        "env" => {
            for i in 0..args.len() {
                let a = args[i].as_str();
                if a == "--" {
                    break;
                }
                if a == "-S" || a == "--split-string" || is_short_flag_containing(a, 'S') {
                    if let Some(code) = args.get(i + 1) {
                        out.push(Subcommand {
                            code: code.clone(),
                            dialect,
                            in_subshell: true,
                        });
                    }
                    break;
                }
                if let Some(code) = a.strip_prefix("--split-string=") {
                    out.push(Subcommand {
                        code: code.to_string(),
                        dialect,
                        in_subshell: true,
                    });
                    break;
                }
                if let Some(code) = a.strip_prefix("-S") {
                    if !code.is_empty() {
                        out.push(Subcommand {
                            code: code.to_string(),
                            dialect,
                            in_subshell: true,
                        });
                        break;
                    }
                }
            }
        }
        "eval" if !args.is_empty() => {
            out.push(Subcommand {
                code: args.join(" "),
                dialect,
                in_subshell: false,
            });
        }
        _ => {}
    }
    out
}

fn scan_balanced_parens(chars: &[char], open_idx: usize, dialect: Dialect) -> Option<(String, usize)> {
    let mut depth = 1usize;
    let mut i = open_idx + 1;
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`')) && next.is_some() {
                    i += 2;
                    continue;
                }
                if ch == '$' && next == Some('\'') {
                    let (_, next_i, _) = decode_ansi_c(chars, i);
                    i = next_i;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                } else if ch == '(' {
                    depth += 1;
                } else if ch == ')' {
                    depth -= 1;
                    if depth == 0 {
                        let inner: String = chars[open_idx + 1..i].iter().collect();
                        return Some((inner, i + 1));
                    }
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        i += 1;
                    } else {
                        quote = None;
                    }
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    i += 1;
                } else if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
            }
        }
        i += 1;
    }
    None
}

fn scan_balanced_braces(chars: &[char], open_idx: usize, dialect: Dialect) -> Option<(String, usize)> {
    let mut depth = 1usize;
    let mut i = open_idx + 1;
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`')) && next.is_some() {
                    i += 2;
                    continue;
                }
                if ch == '$' && next == Some('\'') {
                    let (_, next_i, _) = decode_ansi_c(chars, i);
                    i = next_i;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                } else if ch == '{' {
                    depth += 1;
                } else if ch == '}' {
                    depth -= 1;
                    if depth == 0 {
                        let inner: String = chars[open_idx + 1..i].iter().collect();
                        return Some((inner, i + 1));
                    }
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        i += 1;
                    } else {
                        quote = None;
                    }
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    i += 1;
                } else if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
            }
        }
        i += 1;
    }
    None
}

fn extract_inline_subcommands(raw: &str, dialect: Dialect) -> Vec<Subcommand> {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = Vec::new();
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut i = 0;

    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`')) && next.is_some() {
                    i += 2;
                    continue;
                }
                if ch == '$' && next == Some('\'') {
                    let (_, next_i, _) = decode_ansi_c(&chars, i);
                    i = next_i;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                    i += 1;
                    continue;
                }
                if ch == '$' && next == Some('(') {
                    if let Some((inner, end_i)) = scan_balanced_parens(&chars, i + 1, dialect) {
                        out.push(Subcommand {
                            code: inner,
                            dialect,
                            in_subshell: true,
                        });
                        i = end_i;
                        continue;
                    }
                }
                if dialect == Dialect::Posix && matches!(ch, '<' | '>') && next == Some('(') {
                    if let Some((inner, end_i)) = scan_balanced_parens(&chars, i + 1, dialect) {
                        out.push(Subcommand {
                            code: inner,
                            dialect: Dialect::Posix,
                            in_subshell: true,
                        });
                        i = end_i;
                        continue;
                    }
                }
                if dialect == Dialect::Posix && ch == '`' {
                    let mut j = i + 1;
                    let mut bt = String::new();
                    let mut closed = false;
                    while j < chars.len() {
                        if chars[j] == '\\' && j + 1 < chars.len() {
                            bt.push(chars[j + 1]);
                            j += 2;
                            continue;
                        }
                        if chars[j] == '`' {
                            closed = true;
                            j += 1;
                            break;
                        }
                        bt.push(chars[j]);
                        j += 1;
                    }
                    if closed && !bt.trim().is_empty() {
                        out.push(Subcommand {
                            code: bt,
                            dialect: Dialect::Posix,
                            in_subshell: true,
                        });
                        i = j;
                        continue;
                    }
                }
                if ch == '(' {
                    let prev_ok = i == 0
                        || chars[i - 1].is_whitespace()
                        || matches!(chars[i - 1], ';' | '|' | '&' | '(' | '{');
                    if prev_ok {
                        if let Some((inner, end_i)) = scan_balanced_parens(&chars, i, dialect) {
                            out.push(Subcommand {
                                code: inner,
                                dialect,
                                in_subshell: true,
                            });
                            i = end_i;
                            continue;
                        }
                    }
                }
                if ch == '{' && is_brace_group_open(&chars, i) {
                    if let Some((inner, end_i)) = scan_balanced_braces(&chars, i, dialect) {
                        out.push(Subcommand {
                            code: inner,
                            dialect,
                            in_subshell: dialect == Dialect::PowerShell,
                        });
                        i = end_i;
                        continue;
                    }
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        i += 1;
                    } else {
                        quote = None;
                    }
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    i += 2;
                    continue;
                }
                if ch == '$' && next == Some('(') {
                    if let Some((inner, end_i)) = scan_balanced_parens(&chars, i + 1, dialect) {
                        out.push(Subcommand {
                            code: inner,
                            dialect,
                            in_subshell: true,
                        });
                        i = end_i;
                        continue;
                    }
                }
                if dialect == Dialect::Posix && ch == '`' {
                    let mut j = i + 1;
                    let mut bt = String::new();
                    let mut closed = false;
                    while j < chars.len() {
                        if chars[j] == '\\' && j + 1 < chars.len() {
                            bt.push(chars[j + 1]);
                            j += 2;
                            continue;
                        }
                        if chars[j] == '`' {
                            closed = true;
                            j += 1;
                            break;
                        }
                        bt.push(chars[j]);
                        j += 1;
                    }
                    if closed && !bt.trim().is_empty() {
                        out.push(Subcommand {
                            code: bt,
                            dialect: Dialect::Posix,
                            in_subshell: true,
                        });
                        i = j;
                        continue;
                    }
                }
                if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
            }
        }
        i += 1;
    }
    out
}

fn lookup_var<'a>(vars: &'a BTreeMap<String, String>, name: &str, dialect: Dialect) -> Option<&'a str> {
    if let Some(v) = vars.get(name) {
        return Some(v.as_str());
    }
    if dialect == Dialect::PowerShell {
        for (k, v) in vars {
            if k.eq_ignore_ascii_case(name) {
                return Some(v.as_str());
            }
        }
    }
    None
}

fn expand_vars_in_segment(raw: &str, vars: &BTreeMap<String, String>, dialect: Dialect) -> String {
    if vars.is_empty() {
        return raw.to_string();
    }
    let chars: Vec<char> = raw.chars().collect();
    let cap = (raw.len() * 4).max(4096);
    let mut out = String::with_capacity(raw.len());
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut i = 0;

    while i < chars.len() && out.len() < cap {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if ch == '\\' || (dialect == Dialect::PowerShell && ch == '`') {
                    if let Some(nxt) = next {
                        out.push(ch);
                        out.push(nxt);
                        i += 2;
                        continue;
                    }
                }
                if ch == '$' && next == Some('\'') {
                    out.push('$');
                    out.push('\'');
                    i += 2;
                    while i < chars.len() {
                        let c = chars[i];
                        out.push(c);
                        if c == '\\' && i + 1 < chars.len() {
                            i += 1;
                            out.push(chars[i]);
                            i += 1;
                            continue;
                        }
                        i += 1;
                        if c == '\'' {
                            break;
                        }
                    }
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                    out.push(ch);
                    i += 1;
                    continue;
                }
            }
            Some('\'') => {
                out.push(ch);
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        out.push('\'');
                        i += 2;
                        continue;
                    }
                    quote = None;
                }
                i += 1;
                continue;
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    out.push(ch);
                    out.push(next.unwrap());
                    i += 2;
                    continue;
                }
                if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                    out.push(ch);
                    i += 1;
                    continue;
                }
                if ch == '"' {
                    quote = None;
                    in_backtick = false;
                    out.push(ch);
                    i += 1;
                    continue;
                }
            }
        }

        if ch == '$' {
            if next == Some('{') {
                let mut j = i + 2;
                let mut name = String::new();
                while j < chars.len() && (chars[j].is_ascii_alphanumeric() || chars[j] == '_') {
                    name.push(chars[j]);
                    j += 1;
                }
                if j < chars.len() && chars[j] == '}' && !name.is_empty() {
                    if let Some(val) = lookup_var(vars, &name, dialect) {
                        out.push_str(val);
                        i = j + 1;
                        continue;
                    }
                }
            } else if next.is_some_and(|c| c.is_ascii_alphabetic() || c == '_') {
                let mut j = i + 1;
                let mut name = String::new();
                while j < chars.len() && (chars[j].is_ascii_alphanumeric() || chars[j] == '_') {
                    name.push(chars[j]);
                    j += 1;
                }
                if dialect == Dialect::PowerShell
                    && name.eq_ignore_ascii_case("env")
                    && chars.get(j) == Some(&':')
                {
                    let mut k = j + 1;
                    let mut env_name = String::new();
                    while k < chars.len() && (chars[k].is_ascii_alphanumeric() || chars[k] == '_') {
                        env_name.push(chars[k]);
                        k += 1;
                    }
                    if !env_name.is_empty() {
                        if let Some(val) = lookup_var(vars, &env_name, dialect) {
                            out.push_str(val);
                            i = k;
                            continue;
                        }
                    }
                }
                if let Some(val) = lookup_var(vars, &name, dialect) {
                    out.push_str(val);
                    i = j;
                    continue;
                }
            }
        }

        out.push(ch);
        i += 1;
    }
    out
}

fn is_valid_var_name(name: &str) -> bool {
    let mut chars = name.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    (first.is_ascii_alphabetic() || first == '_')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn insert_tracked_var(vars: &mut BTreeMap<String, String>, name: &str, val: &str) {
    if vars.len() >= MAX_TRACKED_VARS && !vars.contains_key(name) {
        return;
    }
    let truncated: String = val.chars().take(MAX_VAR_VALUE_LEN).collect();
    vars.insert(name.to_string(), truncated);
}

/// Record simple shell variable assignments (`VAR=VAL`, `export VAR=VAL`, PowerShell `$VAR = VAL`).
fn record_segment_assignments(
    words: &[String],
    vars: &mut BTreeMap<String, String>,
    dialect: Dialect,
) {
    if words.is_empty() {
        return;
    }
    // PowerShell assignment: `$VAR = VAL` or `$env:VAR = VAL` (or `$VAR=VAL` single token).
    if dialect == Dialect::PowerShell {
        if let Some(first) = words.first() {
            if let Some(rest) = first.strip_prefix('$') {
                let clean_name = rest
                    .strip_prefix("env:")
                    .or_else(|| rest.strip_prefix("ENV:"))
                    .unwrap_or(rest);
                if words.len() >= 3 && words[1] == "=" && is_valid_var_name(clean_name) {
                    insert_tracked_var(vars, clean_name, &words[2]);
                    return;
                }
                if let Some((n, v)) = clean_name.split_once('=') {
                    let n_trim = n.trim();
                    if is_valid_var_name(n_trim) {
                        insert_tracked_var(vars, n_trim, v.trim());
                        return;
                    }
                }
            }
        }
    }

    let mut i = 0;
    let first_lower = words[0].to_ascii_lowercase();
    if matches!(
        first_lower.as_str(),
        "export" | "local" | "declare" | "readonly" | "typeset"
    ) {
        i = 1;
        while i < words.len() && words[i].starts_with('-') {
            i += 1;
        }
        while i < words.len() {
            if is_env_assignment(&words[i]) {
                if let Some((k, v)) = words[i].split_once('=') {
                    insert_tracked_var(vars, k, v);
                }
            }
            i += 1;
        }
        return;
    }

    while i < words.len() && is_env_assignment(&words[i]) {
        if let Some((k, v)) = words[i].split_once('=') {
            insert_tracked_var(vars, k, v);
        }
        i += 1;
    }
}

// ---- Path normalization & role/scope helpers ----------------------------------------------------

fn strip_outer_quotes(s: &str) -> &str {
    let t = s.trim();
    if t.len() >= 2 {
        let bytes = t.as_bytes();
        if (bytes[0] == b'"' && bytes[t.len() - 1] == b'"')
            || (bytes[0] == b'\'' && bytes[t.len() - 1] == b'\'')
        {
            return &t[1..t.len() - 1];
        }
    }
    t
}

fn has_drive_prefix(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() >= 3
        && b[0].is_ascii_alphabetic()
        && b[1] == b':'
        && (b[2] == b'/' || b[2] == b'\\')
}

fn posix_normalize(raw: &str) -> String {
    let s = raw.replace('\\', "/");
    let (prefix, rest, is_abs) = if has_drive_prefix(&s) {
        (format!("{}:/", s.as_bytes()[0] as char), &s[3..], true)
    } else if let Some(after) = s.strip_prefix('/') {
        ("/".to_string(), after, true)
    } else {
        (String::new(), s.as_str(), false)
    };

    let mut parts: Vec<&str> = Vec::new();
    for seg in rest.split('/') {
        if seg.is_empty() || seg == "." {
            continue;
        }
        if seg == ".." {
            if let Some(last) = parts.last() {
                if *last != ".." {
                    parts.pop();
                    continue;
                }
            }
            if !is_abs {
                parts.push("..");
            }
        } else {
            parts.push(seg);
        }
    }

    if parts.is_empty() {
        if is_abs {
            prefix
        } else {
            String::new()
        }
    } else {
        format!("{prefix}{}", parts.join("/"))
    }
}

pub fn rel_of(target: &str, root: &Path) -> String {
    let cleaned = strip_outer_quotes(target).replace('\\', "/");
    if cleaned.is_empty() {
        return String::new();
    }
    let norm_target = posix_normalize(&cleaned);
    let is_abs = has_drive_prefix(&norm_target) || norm_target.starts_with('/');
    if is_abs {
        let root_str = root.to_string_lossy().replace('\\', "/");
        let mut norm_root = posix_normalize(&root_str);
        while norm_root.len() > 1 && norm_root.ends_with('/') && !is_drive_root(&norm_root) {
            norm_root.pop();
        }
        let cmp_ci = has_drive_prefix(&norm_target) && has_drive_prefix(&norm_root);
        let root_matches = if cmp_ci {
            norm_target.len() >= norm_root.len()
                && norm_target[..norm_root.len()].eq_ignore_ascii_case(&norm_root)
        } else {
            norm_target.starts_with(&norm_root)
        };
        if root_matches {
            if norm_target.len() == norm_root.len() {
                return String::new();
            }
            if norm_root.ends_with('/') {
                return norm_target[norm_root.len()..].to_string();
            }
            if norm_target.as_bytes().get(norm_root.len()) == Some(&b'/') {
                return norm_target[norm_root.len() + 1..].to_string();
            }
        }
    }
    norm_target
}

fn is_drive_root(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 3 && b[0].is_ascii_alphabetic() && b[1] == b':' && b[2] == b'/'
}

fn is_protected_path(target: &str, root: &Path) -> bool {
    let rel = rel_of(target, root);
    if rel.is_empty() {
        return false;
    }
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    let Some(&first) = parts.first() else {
        return false;
    };
    if first == ".forma" && parts.get(1) == Some(&"board") && parts.get(2) == Some(&"tmp") {
        return false;
    }
    let last = parts[parts.len() - 1];
    if PROTECTED_ROOTS.contains(&first) {
        return true;
    }
    if parts.contains(&"vars") {
        return true;
    }
    if PROTECTED_FILES.contains(&last) {
        return true;
    }
    false
}

fn is_write_law_path(target: &str, root: &Path) -> bool {
    let rel = rel_of(target, root);
    if rel.is_empty() {
        return false;
    }
    let lower = rel.to_ascii_lowercase();
    let last = lower.rsplit('/').next().unwrap_or(&lower);
    WRITE_LAW_FILES.contains(&last)
}

fn find_write_law_in_segment(raw: &str, root: &Path) -> Option<String> {
    let lower = raw.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    for &name in WRITE_LAW_FILES {
        let mut search_from = 0;
        while let Some(pos) = lower[search_from..].find(name) {
            let abs = search_from + pos;
            let end = abs + name.len();
            let before_ok = abs == 0
                || matches!(
                    bytes[abs - 1],
                    b' ' | b'\t'
                        | b'\r'
                        | b'\n'
                        | b'"'
                        | b'\''
                        | b'`'
                        | b'/'
                        | b'\\'
                        | b'>'
                        | b'|'
                        | b'&'
                        | b';'
                        | b'='
                );
            let after_ok = end == bytes.len()
                || !(bytes[end].is_ascii_alphanumeric() || bytes[end] == b'_');
            if before_ok && after_ok {
                return Some(rel_of(&raw[abs..end], root));
            }
            search_from = abs + 1;
        }
    }
    None
}

fn is_card_dir_rel(rel: &str) -> bool {
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').collect();
    for w in parts.windows(2) {
        if w[0] == ".devtool" && w[1] == "features" {
            return true;
        }
    }
    false
}

fn extract_card_id_from_feature_file(rel: &str) -> Option<String> {
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').collect();
    if parts.len() < 3 {
        return None;
    }
    let last_idx = parts.len() - 1;
    if parts[last_idx - 2] != ".devtool" || parts[last_idx - 1] != "features" {
        return None;
    }
    let file = parts[last_idx];
    if !file.ends_with(".md") {
        return None;
    }
    let rest = file.strip_prefix("card-")?;
    let dash = rest.find('-')?;
    let digits = &rest[..dash];
    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    Some(format!("card-{digits}"))
}

fn is_card_folder_name(seg: &str) -> bool {
    let Some(digits) = seg.strip_prefix("card-") else {
        return false;
    };
    !digits.is_empty() && digits.bytes().all(|b| b.is_ascii_digit())
}

fn is_material_outside_card(rel: &str) -> bool {
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    for i in 0..parts.len().saturating_sub(1) {
        if parts[i] == "project" && parts[i + 1] == "cards" {
            let after = &parts[i + 2..];
            if after.is_empty() {
                return true;
            }
            if is_card_folder_name(after[0]) {
                return false;
            }
            if after.len() == 1 && after[0] == "readme.md" {
                return false;
            }
            return true;
        }
    }
    false
}

fn is_product_path(target: &str, root: &Path) -> bool {
    let rel = rel_of(target, root);
    let lower = rel.to_ascii_lowercase();
    if lower == "project" {
        return true;
    }
    let Some(rest) = lower.strip_prefix("project/") else {
        return false;
    };
    let sub = rest.split('/').next().unwrap_or("");
    if sub.is_empty() {
        return true;
    }
    !BOOKKEEPING_DIRS.contains(&sub)
}

/// Returns true when `target` is a Run role profile path allowed for Epic 3 `Kit`
/// role creation/extension:
/// - `.forma/protocol/skills/forma/core/agents-canon/run/<file>`
/// - `project/extensions/<layer>/agents/run/<file>`
/// - `project/extensions/<layer>/<engine>/agents/run/<file>`
pub fn is_kit_role_path(target: &str, root: &Path) -> bool {
    let rel = posix_normalize(&rel_of(target, root));
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    if parts.is_empty() || parts.contains(&"..") {
        return false;
    }
    if parts.len() >= 7
        && parts[0] == ".forma"
        && parts[1] == "protocol"
        && parts[2] == "skills"
        && parts[3] == "forma"
        && parts[4] == "core"
        && parts[5] == "agents-canon"
        && parts[6] == "run"
        && parts.len() >= 8
    {
        return true;
    }
    if parts.len() >= 6
        && parts[0] == "project"
        && parts[1] == "extensions"
        && parts[3] == "agents"
        && parts[4] == "run"
    {
        return true;
    }
    if parts.len() >= 7
        && parts[0] == "project"
        && parts[1] == "extensions"
        && parts[4] == "agents"
        && parts[5] == "run"
    {
        return true;
    }
    false
}

/// Returns true when `target` lies inside protocol/infra trees outside Epic 3 `Kit`
/// role-only boundaries (i.e. `.forma/protocol/`, `.forma/board/` except `tmp/`,
/// `.forma/rules/`, `.forma/scripts/`, `.forma/bin/` when not an `is_kit_role_path`).
pub fn is_kit_forbidden_protocol_path(target: &str, root: &Path) -> bool {
    let rel = posix_normalize(&rel_of(target, root));
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    if parts.len() < 2 || parts[0] != ".forma" {
        return false;
    }
    if parts[1] == "board" && parts.get(2) == Some(&"tmp") {
        return false;
    }
    if matches!(parts[1], "protocol" | "board" | "rules" | "scripts" | "bin") {
        return !is_kit_role_path(target, root);
    }
    false
}

fn is_resources_path(target: &str, root: &Path) -> bool {
    let rel = posix_normalize(&rel_of(target, root));
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    parts.len() >= 2 && parts[0] == "project" && parts[1] == "resources" && !parts.contains(&"..")
}

fn is_living_path(target: &str, root: &Path) -> bool {
    let rel = posix_normalize(&rel_of(target, root));
    let lower = rel.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    parts.len() >= 3 && parts[0] == ".forma" && parts[1] == "living" && !parts.contains(&"..")
}

fn is_plumb_allowed_write_path(target: &str, root: &Path) -> bool {
    let raw = strip_outer_quotes(target).replace('\\', "/");
    if raw.is_empty() {
        return false;
    }
    let norm_raw = posix_normalize(&raw);
    if is_ram_disk_tmp(&norm_raw) {
        return true;
    }
    let rel = posix_normalize(&rel_of(target, root));
    if is_ram_disk_tmp(&rel) {
        return true;
    }
    is_card_work_path(&rel) || is_living_path(target, root)
}

/// Validate one `stage:executor` slot in Epic 5 `Core` (`balance`).
/// Epic 5 internal slots belong strictly to `core` (plus `human:human`), never `intent`.
pub fn validate_epic5_slot(slot: &str) -> Result<(), String> {
    let norm = slot.trim().to_ascii_lowercase();
    if norm.is_empty() {
        return Err("empty Epic 5 Core slot".to_string());
    }
    let Some((stage, executor)) = norm.split_once(':') else {
        return Err(format!(
            "Epic 5 Core slot '{slot}' must use stage:executor syntax"
        ));
    };
    if stage == "intent" || executor.split('/').any(|part| part.trim_end_matches('?') == "intent") {
        return Err(format!(
            "Epic 5 Core internal slot '{slot}' forbids intent (expected spec:core|kit:core|run:core|human:human|core:core)"
        ));
    }
    if EPIC5_CORE_SLOTS.contains(&norm.as_str()) {
        Ok(())
    } else {
        Err(format!(
            "invalid Epic 5 Core slot '{slot}' (expected one of {})",
            EPIC5_CORE_SLOTS.join(", ")
        ))
    }
}

fn is_ram_disk_tmp(norm: &str) -> bool {
    let lower = norm.to_ascii_lowercase();
    lower.starts_with("r:/forma-tmp/") && lower.len() > "r:/forma-tmp/".len()
}

fn is_card_work_path(norm: &str) -> bool {
    let lower = norm.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    parts.len() >= 5
        && parts[0] == "project"
        && parts[1] == "cards"
        && is_card_folder_name(parts[2])
        && parts[3] == "work"
}

fn is_core_living_json_path(norm: &str) -> bool {
    let lower = norm.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    parts.len() == 3
        && parts[0] == ".forma"
        && parts[1] == "living"
        && parts[2].starts_with("core-")
        && parts[2].ends_with(".json")
        && parts[2].len() > "core-.json".len()
}

fn is_graphify_out_path(norm: &str) -> bool {
    let lower = norm.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('/').filter(|p| !p.is_empty()).collect();
    parts.len() >= 2 && parts[0] == "graphify-out" && !parts.contains(&"..")
}

fn is_verifier_allowed_write_path(target: &str, root: &Path) -> bool {
    let raw = strip_outer_quotes(target).replace('\\', "/");
    if raw.is_empty() {
        return false;
    }
    let norm_raw = posix_normalize(&raw);
    if is_ram_disk_tmp(&norm_raw) {
        return true;
    }
    let rel = posix_normalize(&rel_of(target, root));
    if is_ram_disk_tmp(&rel) {
        return true;
    }
    is_card_work_path(&rel) || is_core_living_json_path(&rel) || is_graphify_out_path(&rel)
}

fn is_credential_allowed_target(rel: &str) -> bool {
    let lower = rel.to_ascii_lowercase();
    matches!(
        lower.as_str(),
        ".env" | ".env.example" | "vars/credentials.md" | "project/vars/credentials.md"
    )
}

fn extract_path_refs(raw: &str, needle: &str) -> Vec<String> {
    let lower = raw.to_ascii_lowercase().replace('\\', "/");
    let needle_norm = needle.to_ascii_lowercase().replace('\\', "/");
    let bytes = lower.as_bytes();
    let mut out = Vec::new();
    let mut from = 0;
    while let Some(pos) = lower[from..].find(&needle_norm) {
        let abs = from + pos;
        let before_ok = abs == 0
            || !(bytes[abs - 1].is_ascii_alphanumeric() || bytes[abs - 1] == b'_');
        if before_ok {
            let mut end = abs;
            while end < bytes.len()
                && !matches!(
                    bytes[end],
                    b' ' | b'\t'
                        | b'\r'
                        | b'\n'
                        | b'"'
                        | b'\''
                        | b'`'
                        | b';'
                        | b'|'
                        | b'&'
                        | b'<'
                        | b'>'
                        | b'('
                        | b')'
                )
            {
                end += 1;
            }
            out.push(raw[abs..end].to_string());
        }
        from = abs + 1;
    }
    out
}

// ---- Direct external agent CLI guard ------------------------------------------------------------

fn is_agent_readonly_head(head: &str) -> bool {
    matches!(
        head.to_ascii_lowercase().as_str(),
        "--version" | "--help" | "-h" | "-v" | "help" | "models" | "auth" | "login"
    )
}

fn has_word_token(s: &str, target: &str) -> bool {
    s.split_whitespace()
        .any(|t| strip_outer_quotes(t).eq_ignore_ascii_case(target))
}

fn has_print_flag(rest: &str) -> bool {
    rest.split_whitespace().any(|t| {
        let u = strip_outer_quotes(t);
        u == "-p"
            || u == "--print"
            || u == "--prompt"
            || u.starts_with("--print=")
            || u.starts_with("--prompt=")
            || u.starts_with("-p=")
    })
}

fn path_basename_lower(tok: &str) -> String {
    strip_outer_quotes(tok)
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .to_ascii_lowercase()
}

fn is_dispatch_node_segment(words: &[String], cmd_idx: usize) -> bool {
    let bin = normalize_command_name(&words[cmd_idx]);
    if bin == "dispatch-node.cjs" {
        return true;
    }
    if !matches!(bin.as_str(), "node" | "nodejs" | "bun") {
        return false;
    }
    let args = &words[cmd_idx + 1..];
    let mut i = 0;
    while i < args.len() {
        let a = args[i].as_str();
        if a == "--" {
            return args
                .get(i + 1)
                .is_some_and(|s| path_basename_lower(s) == "dispatch-node.cjs");
        }
        if matches!(a, "-e" | "--eval" | "-p" | "--print") || a.starts_with("--eval=") {
            return false;
        }
        if matches!(
            a,
            "-r" | "--require" | "--import" | "--loader" | "--experimental-loader" | "--env-file"
        ) {
            i += 2;
            continue;
        }
        if a.starts_with('-') {
            i += 1;
            continue;
        }
        return path_basename_lower(a) == "dispatch-node.cjs";
    }
    false
}

pub fn agent_cli_violation_with_dialect(cmd: &str, dialect: Dialect) -> Option<String> {
    if cmd.trim().is_empty() {
        return None;
    }
    for seg in split_segments_with_dialect(cmd, dialect) {
        let (words, _) = tokenize_words_with_meta(&seg.raw, dialect);
        if let Some(idx) = command_index(&words) {
            if !is_dispatch_node_segment(&words, idx) {
                let bin = normalize_command_name(&words[idx]);
                if matches!(bin.as_str(), "opencode" | "claude" | "qwen" | "codex") {
                    let rest_words = &words[idx + 1..];
                    let rest = rest_words.join(" ");
                    let head = rest_words.first().map(|s| s.as_str()).unwrap_or("");
                    if !is_agent_readonly_head(head) {
                        let print_flag = has_print_flag(&rest);
                        let is_exec = match bin.as_str() {
                            "opencode" => has_word_token(&rest, "run"),
                            "claude" => print_flag,
                            "qwen" => print_flag || !rest.trim().is_empty(),
                            "codex" => has_word_token(&rest, "exec") || !rest.trim().is_empty(),
                            _ => false,
                        };
                        if is_exec {
                            return Some(bin);
                        }
                    }
                }
            }
        }
    }
    None
}

pub fn agent_cli_violation(cmd: &str) -> Option<String> {
    agent_cli_violation_with_dialect(cmd, Dialect::Posix)
}

// ---- PreToolUse secret scanner ------------------------------------------------------------------

fn is_word_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

fn has_digit_and_alpha(s: &[u8]) -> bool {
    let mut digit = false;
    let mut alpha = false;
    for &b in s {
        if b.is_ascii_digit() {
            digit = true;
        } else if b.is_ascii_alphabetic() {
            alpha = true;
        }
    }
    digit && alpha
}

struct KeyRule {
    prefix: &'static [u8],
    min_body_len: usize,
    allow_dash: bool,
    allow_underscore: bool,
    require_word_end: bool,
    family: &'static str,
}

fn scan_prefixed_keys(
    bytes: &[u8],
    rule: &KeyRule,
    seen_positions: &mut Vec<(usize, &'static str)>,
) {
    let prefix = rule.prefix;
    if bytes.len() < prefix.len() + rule.min_body_len {
        return;
    }
    let mut i = 0;
    while i + prefix.len() <= bytes.len() {
        if &bytes[i..i + prefix.len()] == prefix {
            let start_ok = i == 0 || !is_word_byte(bytes[i - 1]);
            if start_ok {
                let mut end = i + prefix.len();
                while end < bytes.len() {
                    let b = bytes[end];
                    let ok = b.is_ascii_alphanumeric()
                        || (rule.allow_underscore && b == b'_')
                        || (rule.allow_dash && b == b'-');
                    if !ok {
                        break;
                    }
                    end += 1;
                }
                let body = &bytes[i + prefix.len()..end];
                let end_ok =
                    !rule.require_word_end || end == bytes.len() || !is_word_byte(bytes[end]);
                if body.len() >= rule.min_body_len && end_ok && has_digit_and_alpha(body) {
                    if !seen_positions.iter().any(|(p, _)| *p == i) {
                        seen_positions.push((i, rule.family));
                    }
                    i = end;
                    continue;
                }
            }
        }
        i += 1;
    }
}

fn scan_akia_keys(bytes: &[u8], seen_positions: &mut Vec<(usize, &'static str)>) {
    let prefix = b"AKIA";
    if bytes.len() < 20 {
        return;
    }
    let mut i = 0;
    while i + 20 <= bytes.len() {
        if &bytes[i..i + 4] == prefix {
            let start_ok = i == 0 || !is_word_byte(bytes[i - 1]);
            let body = &bytes[i + 4..i + 20];
            let body_ok = body
                .iter()
                .all(|&b| b.is_ascii_uppercase() || b.is_ascii_digit());
            let end_ok = i + 20 == bytes.len() || !is_word_byte(bytes[i + 20]);
            if start_ok && body_ok && end_ok {
                if !seen_positions.iter().any(|(p, _)| *p == i) {
                    seen_positions.push((i, "aws-access-key"));
                }
                i += 20;
                continue;
            }
        }
        i += 1;
    }
}

fn scan_pem_private_keys(bytes: &[u8], seen_positions: &mut Vec<(usize, &'static str)>) {
    let open = b"-----BEGIN ";
    let mid = b"PRIVATE KEY";
    let close = b"-----";
    let mut i = 0;
    while i + open.len() + mid.len() + close.len() <= bytes.len() {
        if &bytes[i..i + open.len()] == open {
            let mut j = i + open.len();
            while j < bytes.len() && bytes[j] != b'\n' && bytes[j] != b'\r' && j - i < 80 {
                if bytes[j..].starts_with(mid) {
                    let after_mid = j + mid.len();
                    let label = &bytes[i + open.len()..j];
                    let label_ok = label
                        .iter()
                        .all(|&b| b.is_ascii_uppercase() || b.is_ascii_digit() || b == b' ');
                    let tail_ok = bytes[after_mid..].starts_with(close)
                        || bytes[after_mid..].starts_with(b" BLOCK-----");
                    if label_ok && tail_ok {
                        if !seen_positions.iter().any(|(p, _)| *p == i) {
                            seen_positions.push((i, "private-key-pem"));
                        }
                        i = after_mid + close.len();
                        break;
                    }
                }
                j += 1;
            }
        }
        i += 1;
    }
}

/// Scan incoming write text for high-confidence secret values.
/// Returns only family names (never the secret values themselves).
pub fn scan_secrets(text: &str) -> Vec<&'static str> {
    const RULES: &[KeyRule] = &[
        // Longer prefix first so sk-or-v1-... is attributed accurately and not double-counted as sk-.
        KeyRule {
            prefix: b"sk-or-v1-",
            min_body_len: 16,
            allow_dash: true,
            allow_underscore: true,
            require_word_end: false,
            family: "sk-or-v1",
        },
        KeyRule {
            prefix: b"sk-",
            min_body_len: 21,
            allow_dash: true,
            allow_underscore: true,
            require_word_end: false,
            family: "sk-api-key",
        },
        KeyRule {
            prefix: b"ghp_",
            min_body_len: 20,
            allow_dash: false,
            allow_underscore: false,
            require_word_end: true,
            family: "github-ghp",
        },
        KeyRule {
            prefix: b"gho_",
            min_body_len: 30,
            allow_dash: false,
            allow_underscore: false,
            require_word_end: true,
            family: "github-token",
        },
        KeyRule {
            prefix: b"ghu_",
            min_body_len: 30,
            allow_dash: false,
            allow_underscore: false,
            require_word_end: true,
            family: "github-token",
        },
        KeyRule {
            prefix: b"ghs_",
            min_body_len: 30,
            allow_dash: false,
            allow_underscore: false,
            require_word_end: true,
            family: "github-token",
        },
        KeyRule {
            prefix: b"ghr_",
            min_body_len: 30,
            allow_dash: false,
            allow_underscore: false,
            require_word_end: true,
            family: "github-token",
        },
        KeyRule {
            prefix: b"github_pat_",
            min_body_len: 22,
            allow_dash: false,
            allow_underscore: true,
            require_word_end: true,
            family: "github-pat",
        },
    ];

    let bytes = text.as_bytes();
    let mut hits: Vec<(usize, &'static str)> = Vec::new();
    for rule in RULES {
        scan_prefixed_keys(bytes, rule, &mut hits);
    }
    scan_akia_keys(bytes, &mut hits);
    scan_pem_private_keys(bytes, &mut hits);

    hits.sort_by_key(|(pos, _)| *pos);
    hits.into_iter().map(|(_, fam)| fam).collect()
}

// ---- Unlock marker helpers ----------------------------------------------------------------------

fn unlock_marker_paths(root: &Path) -> Vec<PathBuf> {
    UNLOCK_MARKER_RELS.iter().map(|rel| root.join(rel)).collect()
}

fn unlock_active(root: &Path) -> bool {
    unlock_marker_paths(root).iter().any(|p| p.exists())
}

fn consume_unlock(root: &Path) -> bool {
    let mut consumed = false;
    for p in unlock_marker_paths(root) {
        if p.exists() && fs::remove_file(&p).is_ok() {
            consumed = true;
        }
    }
    consumed
}

// ---- Payload extraction helpers -----------------------------------------------------------------

fn resolve_root(payload: &Json) -> PathBuf {
    if let Some(arr) = payload.get("workspacePaths").and_then(|v| v.as_arr()) {
        if let Some(first) = arr.first().and_then(|v| v.as_str()) {
            if !first.trim().is_empty() {
                return PathBuf::from(first);
            }
        }
    }
    env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

fn normalize_call(payload: &Json) -> (String, Option<&Json>) {
    if let Some(tc) = payload.get("toolCall").and_then(|v| v.as_obj()) {
        let name = tc
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let args = tc.get("args");
        return (name, args);
    }
    let name = payload
        .get("tool_name")
        .or_else(|| payload.get("toolName"))
        .or_else(|| payload.get("name"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let args = payload
        .get("tool_input")
        .or_else(|| payload.get("toolInput"))
        .or_else(|| payload.get("args"));
    (name, args)
}

fn arg_by_keys(args: Option<&Json>, keys: &[&str]) -> String {
    let Some(obj) = args.and_then(|v| v.as_obj()) else {
        return String::new();
    };
    for &key in keys {
        for (k, v) in obj {
            if k.eq_ignore_ascii_case(key) {
                if let Some(s) = v.as_str() {
                    if !s.trim().is_empty() {
                        return s.to_string();
                    }
                }
            }
        }
    }
    String::new()
}

fn agent_type_of(payload: &Json, args: Option<&Json>) -> String {
    for key in ["agent_type", "agentType", "TypeName", "typeName"] {
        if let Some(s) = payload.get(key).and_then(|v| v.as_str()) {
            if !s.trim().is_empty() {
                return s.to_string();
            }
        }
    }
    arg_by_keys(args, &["typename", "role", "agent"])
}

fn matches_role_prefix(agent_lower: &str, role: &str) -> bool {
    if agent_lower == role {
        return true;
    }
    let Some(rest) = agent_lower.strip_prefix(role) else {
        return false;
    };
    rest.starts_with('-') || rest.starts_with('_') || rest.starts_with('.')
}

fn is_run_agent(agent: &str) -> bool {
    let lower = agent.trim().to_ascii_lowercase();
    !lower.is_empty() && matches_role_prefix(&lower, "run")
}

fn is_kit_agent(agent: &str) -> bool {
    let lower = agent.trim().to_ascii_lowercase();
    !lower.is_empty() && matches_role_prefix(&lower, "kit")
}

fn is_verifier_agent(agent: &str) -> bool {
    let lower = agent.trim().to_ascii_lowercase();
    !lower.is_empty()
        && (matches_role_prefix(&lower, "executor")
            || matches_role_prefix(&lower, "verifier")
            || matches_role_prefix(&lower, "test-executor")
            || matches_role_prefix(&lower, "extractor"))
}

fn is_core_agent(agent: &str) -> bool {
    let lower = agent.trim().to_ascii_lowercase();
    !lower.is_empty() && matches_role_prefix(&lower, "core")
}

/// Map an agent/helper name onto the canonical 5-helper allowlist:
/// `broker`, `archivist`, `asset-describer` (with `describer` alias), `plumb`, `executor`.
pub fn canonical_helper_name(agent: &str) -> Option<&'static str> {
    let lower = agent.trim().to_ascii_lowercase();
    if lower.is_empty() {
        return None;
    }
    if matches_role_prefix(&lower, "broker") {
        return Some("broker");
    }
    if matches_role_prefix(&lower, "archivist") {
        return Some("archivist");
    }
    if matches_role_prefix(&lower, "asset-describer") || matches_role_prefix(&lower, "describer") {
        return Some("asset-describer");
    }
    if matches_role_prefix(&lower, "plumb") {
        return Some("plumb");
    }
    if matches_role_prefix(&lower, "executor") {
        return Some("executor");
    }
    None
}

pub fn is_allowed_helper(agent: &str) -> bool {
    canonical_helper_name(agent).is_some()
}

fn is_sanctioned_by_field(payload: &Json, args: Option<&Json>) -> bool {
    for key in ["sanction", "sanctioned"] {
        if payload.get(key).and_then(|v| v.as_bool()) == Some(true) {
            return true;
        }
        if args
            .and_then(|a| a.get(key))
            .and_then(|v| v.as_bool())
            == Some(true)
        {
            return true;
        }
    }
    false
}

fn collect_all_strings(val: &Json, out: &mut Vec<String>) {
    match val {
        Json::Str(s) => out.push(s.clone()),
        Json::Arr(items) => {
            for item in items {
                collect_all_strings(item, out);
            }
        }
        Json::Obj(map) => {
            for v in map.values() {
                collect_all_strings(v, out);
            }
        }
        _ => {}
    }
}

fn extract_write_content(args: Option<&Json>) -> String {
    let Some(obj) = args.and_then(|v| v.as_obj()) else {
        return String::new();
    };
    let mut parts = Vec::new();
    for (k, v) in obj {
        let lk = k.to_ascii_lowercase();
        if WRITE_CONTENT_KEYS.contains(&lk.as_str()) {
            if let Some(s) = v.as_str() {
                parts.push(s.to_string());
            }
        } else if matches!(lk.as_str(), "edits" | "replacementchunks") {
            if let Some(items) = v.as_arr() {
                for item in items {
                    if let Some(item_obj) = item.as_obj() {
                        for (ik, iv) in item_obj {
                            let ilk = ik.to_ascii_lowercase();
                            if EDIT_REPLACEMENT_KEYS.contains(&ilk.as_str()) {
                                if let Some(s) = iv.as_str() {
                                    parts.push(s.to_string());
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    parts.join("\n")
}

// ---- Core guard checks --------------------------------------------------------------------------

fn has_recursive_flag(words: &[String]) -> bool {
    for w in words {
        let lower = w.to_ascii_lowercase();
        if lower == "--recursive" || lower == "-recurse" || lower == "/s" {
            return true;
        }
        if let Some(short) = lower.strip_prefix('-') {
            if !short.is_empty()
                && !short.starts_with('-')
                && short.chars().all(|c| c.is_ascii_alphabetic())
                && short.contains('r')
            {
                return true;
            }
        }
    }
    false
}

fn is_dangerous_mask(tok: &str) -> bool {
    matches!(tok, "*" | ".*" | "./*" | "./" | ".")
}

fn is_git_clean_dangerous(words: &[String], cmd_idx: usize, root: &Path) -> bool {
    let args = &words[cmd_idx + 1..];
    if args.first().map(|s| s.to_ascii_lowercase()).as_deref() != Some("clean") {
        return false;
    }
    let flags = &args[1..];
    let mut dry_run = false;
    let mut force_or_dir = false;
    let mut after_dashdash = false;
    let mut paths: Vec<&str> = Vec::new();
    for f in flags {
        if !after_dashdash && f == "--" {
            after_dashdash = true;
            continue;
        }
        if !after_dashdash {
            let lower = f.to_ascii_lowercase();
            if lower == "--dry-run" {
                dry_run = true;
                continue;
            } else if lower == "--force" || lower == "--directories" {
                force_or_dir = true;
                continue;
            } else if let Some(short) = lower.strip_prefix('-') {
                if !short.is_empty()
                    && !short.starts_with('-')
                    && short.chars().all(|c| c.is_ascii_alphabetic())
                {
                    if short.contains('n') {
                        dry_run = true;
                    }
                    if short.contains('f') || short.contains('d') {
                        force_or_dir = true;
                    }
                    continue;
                }
            }
            if lower.starts_with('-') {
                continue;
            }
        }
        paths.push(f.as_str());
    }
    if !force_or_dir || dry_run {
        return false;
    }
    if paths.is_empty() {
        return true;
    }
    paths
        .iter()
        .any(|tok| is_dangerous_mask(tok) || is_protected_path(tok, root))
}

fn is_cmd_switch(tok: &str) -> bool {
    let b = tok.as_bytes();
    b.len() == 2 && b[0] == b'/' && b[1].is_ascii_alphabetic()
}

fn check_delete_segment(words: &[String], root: &Path) -> Option<String> {
    let idx = command_index(words)?;
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];

    if cmd == "git" && is_git_clean_dangerous(words, idx, root) {
        return Some("git clean".to_string());
    }
    if cmd == "find" && args.iter().any(|a| a.eq_ignore_ascii_case("-delete")) {
        for tok in args {
            if tok.starts_with('-') {
                continue;
            }
            if is_protected_path(tok, root) || is_dangerous_mask(tok) {
                return Some(rel_of(tok, root));
            }
        }
        return None;
    }
    if !DELETE_VERBS.contains(&cmd.as_str()) {
        return None;
    }
    let recursive = has_recursive_flag(args);
    let is_move = matches!(cmd.as_str(), "mv" | "move" | "mi" | "move-item");
    let path_args: Vec<&String> = args
        .iter()
        .filter(|tok| !tok.starts_with('-') && !is_cmd_switch(tok))
        .collect();
    let check_len = if is_move && path_args.len() >= 2 {
        path_args.len() - 1
    } else {
        path_args.len()
    };
    for tok in &path_args[..check_len] {
        if is_protected_path(tok, root) {
            return Some(rel_of(tok, root));
        }
        if recursive && is_dangerous_mask(tok) {
            return Some((*tok).clone());
        }
    }
    None
}

fn contains_move_close_target(raw: &str) -> bool {
    const TARGETS: &[&[u8]] = &[b"done", b"close", b"accept", b"core-close"];
    let lower = raw.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let mut from = 0;
    while let Some(pos) = lower[from..].find("--to") {
        let abs = from + pos;
        let before_ok = abs == 0 || bytes[abs - 1].is_ascii_whitespace();
        let mut j = abs + 4;
        if before_ok && j < bytes.len() && (bytes[j] == b'=' || bytes[j].is_ascii_whitespace()) {
            while j < bytes.len() && (bytes[j] == b'=' || bytes[j].is_ascii_whitespace()) {
                j += 1;
            }
            if j < bytes.len() && (bytes[j] == b'"' || bytes[j] == b'\'') {
                j += 1;
            }
            for target in TARGETS {
                if bytes[j..].starts_with(target) {
                    let end = j + target.len();
                    if end == bytes.len()
                        || matches!(
                            bytes[end],
                            b' ' | b'\t' | b'\r' | b'\n' | b'"' | b'\'' | b';' | b'&' | b'|'
                        )
                    {
                        return true;
                    }
                }
            }
        }
        from = abs + 1;
    }
    false
}

fn mentions_card_script(raw: &str, name: &str) -> bool {
    let lower = raw.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let mut from = 0;
    while let Some(pos) = lower[from..].find(name) {
        let abs = from + pos;
        let end = abs + name.len();
        let before_ok = abs == 0 || !is_word_byte(bytes[abs - 1]);
        let after_ok = end == bytes.len()
            || !is_word_byte(bytes[end])
            || bytes[end..].starts_with(b".cjs");
        if before_ok && after_ok {
            return true;
        }
        from = abs + 1;
    }
    false
}

fn has_status_done(args: Option<&Json>) -> bool {
    let Some(a) = args else {
        return false;
    };
    let mut strs = Vec::new();
    collect_all_strings(a, &mut strs);
    let combined = strs.join("\n").to_ascii_lowercase();
    let bytes = combined.as_bytes();
    let mut from = 0;
    while let Some(pos) = combined[from..].find("status:") {
        let abs = from + pos;
        let mut j = abs + "status:".len();
        while j < bytes.len() && matches!(bytes[j], b' ' | b'\t') {
            j += 1;
        }
        if j < bytes.len() && (bytes[j] == b'"' || bytes[j] == b'\'') {
            j += 1;
        }
        if bytes[j..].starts_with(b"done") {
            let end = j + 4;
            if end == bytes.len() || !is_word_byte(bytes[end]) {
                return true;
            }
        }
        from = abs + 1;
    }
    false
}

fn is_persistent_shell(payload: &Json, tool: &str) -> bool {
    if let Some(b) = payload
        .get("persistent_shell")
        .or_else(|| payload.get("persistentShell"))
        .and_then(|v| v.as_bool())
    {
        return b;
    }
    if let Some(engine) = payload.get("engine").and_then(|v| v.as_str()) {
        let e = engine.to_ascii_lowercase();
        if matches!(e.as_str(), "claude" | "zcode" | "dsh" | "deepseek-harness" | "codex") {
            return true;
        }
        if matches!(e.as_str(), "gemini" | "antigravity") {
            return false;
        }
    }
    !matches!(tool, "run_command" | "cmd")
}

struct ShellCtx<'a> {
    root: &'a Path,
    run_agent: bool,
    kit_agent: bool,
    core_agent: bool,
    verifier_agent: bool,
    helper_name: Option<&'static str>,
    sanctioned_by_field: bool,
    marker_active: bool,
    dialect: Dialect,
    persistent_shell: bool,
    in_subshell: bool,
}

fn check_segment_inline_unresolvable(
    seg: &ShellSegment,
    words: &[String],
    unres_flags: &[bool],
    decoded_raw: &str,
    root: &Path,
) -> Option<String> {
    if !(seg.has_unresolvable_ansi_c || unres_flags.iter().any(|&f| f)) {
        return None;
    }
    let cmd_idx = command_index(words);
    let cmd_unres = cmd_idx.is_some_and(|i| unres_flags.get(i).copied().unwrap_or(false));
    let has_sensitive_target = words
        .iter()
        .any(|w| is_protected_path(w, root) || is_write_law_path(w, root) || is_dangerous_mask(w))
        || find_write_law_in_segment(decoded_raw, root).is_some()
        || has_recursive_flag(words);
    if cmd_unres && (words.len() > 1 || has_sensitive_target) {
        return Some("Unresolvable ANSI-C escape at command position.".to_string());
    }
    let is_dangerous_cmd = cmd_idx.is_some_and(|i| {
        let cmd = normalize_command_name(&words[i]);
        DELETE_VERBS.contains(&cmd.as_str()) || WRITE_VERBS.contains(&cmd.as_str())
    });
    if is_dangerous_cmd || has_sensitive_target {
        return Some("Unresolvable ANSI-C escape in sensitive shell command.".to_string());
    }
    None
}

fn check_shell_command(
    command: &str,
    ctx: &ShellCtx<'_>,
    used_unlock: &mut bool,
    vars: &mut BTreeMap<String, String>,
    depth: usize,
) -> Decision {
    if command.trim().is_empty() || depth > MAX_LEX_DEPTH {
        return Decision::allow();
    }

    if let Some(bin) = agent_cli_violation_with_dialect(command, ctx.dialect) {
        return Decision::deny(format!(
            "Direct {bin} invocation bypasses card-move.cjs and dispatch-node.cjs: dispatch through dispatch-node.cjs instead. Read-only probes (--version, --help, models, auth) stay allowed."
        ));
    }

    let segments = split_segments_with_dialect(command, ctx.dialect);
    for (seg_idx, seg) in segments.iter().enumerate() {
        // Record leading assignments before expanding so inline `F=GOAL.md tee "$F"` resolves.
        let (pre_words, _) = tokenize_words_with_meta(&seg.raw, ctx.dialect);
        record_segment_assignments(&pre_words, vars, ctx.dialect);

        let expanded_raw = expand_vars_in_segment(&seg.raw, vars, ctx.dialect);
        let (decoded_raw, decoded_unres) = decode_ansi_c_in_raw(&expanded_raw);
        let expanded_stripped = strip_quoted_for_dialect(&expanded_raw, ctx.dialect);
        let (words, unres_flags) = tokenize_words_with_meta(&expanded_raw, ctx.dialect);

        // Record any newly expanded assignments (e.g. `B=$A`).
        record_segment_assignments(&words, vars, ctx.dialect);

        if let Some(reason) = check_segment_inline_unresolvable(
            &ShellSegment {
                raw: expanded_raw.clone(),
                stripped: expanded_stripped.clone(),
                heredocs: seg.heredocs.clone(),
                piped_to_next: seg.piped_to_next,
                has_unresolvable_ansi_c: seg.has_unresolvable_ansi_c || decoded_unres,
            },
            &words,
            &unres_flags,
            &decoded_raw,
            ctx.root,
        ) {
            return Decision::deny(reason);
        }

        if depth < MAX_LEX_DEPTH {
            for subcmd in unwrap_wrapper_commands(&expanded_raw, &words, ctx.dialect) {
                let sub_ctx = ShellCtx {
                    dialect: subcmd.dialect,
                    in_subshell: ctx.in_subshell || subcmd.in_subshell,
                    ..*ctx
                };
                let mut sub_vars = vars.clone();
                let res = check_shell_command(&subcmd.code, &sub_ctx, used_unlock, &mut sub_vars, depth + 1);
                if !res.allow {
                    return res;
                }
            }
            for subcmd in extract_inline_subcommands(&expanded_raw, ctx.dialect) {
                let sub_ctx = ShellCtx {
                    dialect: subcmd.dialect,
                    in_subshell: ctx.in_subshell || subcmd.in_subshell,
                    ..*ctx
                };
                let mut sub_vars = vars.clone();
                let res = check_shell_command(&subcmd.code, &sub_ctx, used_unlock, &mut sub_vars, depth + 1);
                if !res.allow {
                    return res;
                }
            }
        }

        // Inspect heredoc bodies when the segment command (or next piped stage) is an interpreter.
        if !seg.heredocs.is_empty() && depth < MAX_LEX_DEPTH {
            let cmd_opt = command_index(&words).map(|i| normalize_command_name(&words[i]));
            let next_cmd_opt = if seg.piped_to_next {
                segments.get(seg_idx + 1).and_then(|next_seg| {
                    let (nw, _) = tokenize_words_with_meta(&next_seg.raw, ctx.dialect);
                    command_index(&nw).map(|i| normalize_command_name(&nw[i]))
                })
            } else {
                None
            };
            let target_shell_dialect = cmd_opt
                .as_deref()
                .and_then(is_shell_interpreter)
                .or_else(|| next_cmd_opt.as_deref().and_then(is_shell_interpreter));
            if let Some(hd_dialect) = target_shell_dialect {
                for hd in &seg.heredocs {
                    let sub_ctx = ShellCtx {
                        dialect: hd_dialect,
                        in_subshell: true,
                        ..*ctx
                    };
                    let mut sub_vars = vars.clone();
                    let res = check_shell_command(&hd.body, &sub_ctx, used_unlock, &mut sub_vars, depth + 1);
                    if !res.allow {
                        return res;
                    }
                }
            }
        }

        if let Some(target) = check_delete_segment(&words, ctx.root)
            .or_else(|| check_eval_destructive(&words, &seg.heredocs, ctx.root))
        {
            if ctx.sanctioned_by_field {
                // Explicitly sanctioned on call payload.
            } else if ctx.marker_active {
                *used_unlock = true;
            } else {
                return Decision::deny(format!(
                    "Delete guard blocked destructive operation on protected path: {target}."
                ));
            }
        }

        if (ctx.run_agent || ctx.verifier_agent || ctx.helper_name.is_some())
            && mentions_card_script(&expanded_stripped, "card-move")
            && contains_move_close_target(&decoded_raw)
        {
            return Decision::deny(
                "Run/Executor/Helper confirms nothing: moving a card into done/close/accept/core-close is the receiving node's decision, never the doer's.",
            );
        }

        let seg_starts_subshell = expanded_raw.trim_start().starts_with('(');
        if ctx.persistent_shell && !ctx.in_subshell && !seg_starts_subshell {
            if let Some(idx) = command_index(&words) {
                let cmd = normalize_command_name(&words[idx]);
                if CD_VERBS.contains(&cmd.as_str()) {
                    return Decision::deny(format!(
                        "Top-level {cmd} mutates persistent shell cwd and breaks relative hook/tool paths: use a subshell (cd <dir> && ...) or tool flags such as git -C <dir> / npm --prefix <dir>."
                    ));
                }
            }
        }

        let seg_for_write = ShellSegment {
            raw: expanded_raw.clone(),
            stripped: expanded_stripped.clone(),
            heredocs: seg.heredocs.clone(),
            piped_to_next: seg.piped_to_next,
            has_unresolvable_ansi_c: false,
        };
        if !is_write_segment_parsed(&seg_for_write, ctx.dialect) {
            continue;
        }

        let mut raw_for_targets = decoded_raw.clone();
        let cmd_is_script = command_index(&words)
            .is_some_and(|i| is_script_interpreter(&normalize_command_name(&words[i])));
        if cmd_is_script {
            for hd in &seg.heredocs {
                raw_for_targets.push('\n');
                raw_for_targets.push_str(&hd.body);
            }
        }

        if let Some(law_hit) = find_write_law_in_segment(&raw_for_targets, ctx.root) {
            if ctx.sanctioned_by_field {
                // Explicitly sanctioned on call payload.
            } else if ctx.marker_active {
                *used_unlock = true;
            } else {
                return Decision::deny(format!(
                    "Writing {law_hit} is frozen until human confirmation (write law). Denied without sanction or one-time unlock marker."
                ));
            }
        }

        if ctx.run_agent
            && !mentions_card_script(&expanded_stripped, "new-card")
            && !mentions_card_script(&expanded_stripped, "card-move")
        {
            if let Some(m) = extract_path_refs(&raw_for_targets, ".devtool/features")
                .into_iter()
                .next()
            {
                return Decision::deny(format!(
                    "Run does not write cards directly: {} goes through new-card.cjs / card-move.cjs.",
                    rel_of(&m, ctx.root)
                ));
            }
        }

        if ctx.run_agent {
            for m in extract_path_refs(&raw_for_targets, "project/cards") {
                let rel = rel_of(&m, ctx.root);
                if is_material_outside_card(&rel) {
                    return Decision::deny(format!(
                        "Run writes card material only under project/cards/card-NNN/: command names {rel}."
                    ));
                }
            }
        }

        if ctx.kit_agent {
            for m in extract_path_refs(&raw_for_targets, "project/") {
                if is_product_path(&m, ctx.root) {
                    return Decision::deny(format!(
                        "Kit does not edit product code: {} is outside the kit scope.",
                        rel_of(&m, ctx.root)
                    ));
                }
            }
            for m in extract_path_refs(&raw_for_targets, ".forma/") {
                if is_kit_forbidden_protocol_path(&m, ctx.root) {
                    return Decision::deny(format!(
                        "Kit in Epic 3 only creates/extends Run roles in agents-canon/run/ or project/extensions/*/agents/run/: {} is outside Epic 3 Kit scope.",
                        rel_of(&m, ctx.root)
                    ));
                }
            }
        }

        if ctx.core_agent {
            for m in extract_path_refs(&raw_for_targets, "project/") {
                if is_product_path(&m, ctx.root) {
                    return Decision::deny(format!(
                        "Core audits cycle balance and systemic order; it does not edit product code: {}.",
                        rel_of(&m, ctx.root)
                    ));
                }
            }
        }

        if let Some(helper) = ctx.helper_name {
            if !ctx.verifier_agent {
                if !mentions_card_script(&expanded_stripped, "new-card")
                    && !mentions_card_script(&expanded_stripped, "card-move")
                {
                    if let Some(m) = extract_path_refs(&raw_for_targets, ".devtool/features")
                        .into_iter()
                        .next()
                    {
                        return Decision::deny(format!(
                            "Helper ({helper}) does not write cards directly: {} goes through new-card.cjs / card-move.cjs.",
                            rel_of(&m, ctx.root)
                        ));
                    }
                }
                for m in extract_path_refs(&raw_for_targets, "project/") {
                    let allowed_res = helper == "asset-describer" && is_resources_path(&m, ctx.root);
                    if !allowed_res && is_product_path(&m, ctx.root) {
                        return Decision::deny(format!(
                            "Helper ({helper}) does not edit product code: {}.",
                            rel_of(&m, ctx.root)
                        ));
                    }
                }
            }
        }
    }

    Decision::allow()
}

// ---- Lab polygon gate (FORMA_LAB_GATE=1) --------------------------------------------------------

const LAB_FILE_EXTRA_TOOLS: &[&str] = &[
    "delete_file",
    "remove_file",
    "unlink_file",
    "patch_file",
    "apply_patch",
];

const LAB_EXTRA_MUTATION_VERBS: &[&str] = &[
    "mkdir",
    "md",
    "mklink",
    "ln",
    "chmod",
    "chown",
    "dd",
];

const LAB_GIT_MUTATING_SUBS: &[&str] = &[
    "add",
    "commit",
    "push",
    "reset",
    "checkout",
    "switch",
    "restore",
    "merge",
    "rebase",
    "clean",
    "rm",
    "mv",
    "init",
    "clone",
    "tag",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LabGateConfig {
    pub enabled: bool,
    pub root: Option<PathBuf>,
}

impl LabGateConfig {
    pub fn from_env() -> Self {
        let gate = env::var("FORMA_LAB_GATE").ok();
        let root = env::var("FORMA_LAB_ROOT").ok();
        Self::from_strings(gate.as_deref(), root.as_deref())
    }

    pub fn from_strings(gate: Option<&str>, root: Option<&str>) -> Self {
        let enabled = gate
            .map(|s| matches!(s.trim().to_ascii_lowercase().as_str(), "1" | "true"))
            .unwrap_or(false);
        let lab_root = root
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(PathBuf::from);
        Self {
            enabled,
            root: lab_root,
        }
    }
}

fn is_lab_file_mutation_tool(tool: &str) -> bool {
    FILE_TOOLS.contains(&tool) || LAB_FILE_EXTRA_TOOLS.contains(&tool)
}

fn resolve_normalized_against(raw: &str, base: &Path) -> String {
    let cleaned = strip_outer_quotes(raw).replace('\\', "/");
    if cleaned.is_empty() {
        return String::new();
    }
    let combined = if has_drive_prefix(&cleaned) || cleaned.starts_with('/') {
        cleaned
    } else {
        let base_str = base.to_string_lossy().replace('\\', "/");
        if base_str.ends_with('/') {
            format!("{base_str}{cleaned}")
        } else {
            format!("{base_str}/{cleaned}")
        }
    };
    let mut norm = posix_normalize(&combined);
    while norm.len() > 1 && norm.ends_with('/') && !is_drive_root(&norm) {
        norm.pop();
    }
    norm
}

fn is_norm_inside_lab(norm_target: &str, norm_lab: &str) -> bool {
    if norm_target.is_empty() || norm_lab.is_empty() {
        return false;
    }
    let cmp_ci = has_drive_prefix(norm_target) && has_drive_prefix(norm_lab);
    let eq = |a: &str, b: &str| {
        if cmp_ci {
            a.eq_ignore_ascii_case(b)
        } else {
            a == b
        }
    };
    if eq(norm_target, norm_lab) {
        return true;
    }
    if norm_lab.ends_with('/') {
        return norm_target.len() >= norm_lab.len()
            && eq(&norm_target[..norm_lab.len()], norm_lab);
    }
    norm_target.len() > norm_lab.len()
        && norm_target.as_bytes()[norm_lab.len()] == b'/'
        && eq(&norm_target[..norm_lab.len()], norm_lab)
}

fn is_inside_lab_root(target: &str, workspace_root: &Path, lab_root: &Path) -> bool {
    let norm_target = resolve_normalized_against(target, workspace_root);
    let norm_lab = resolve_normalized_against(&lab_root.to_string_lossy(), workspace_root);
    is_norm_inside_lab(&norm_target, &norm_lab)
}

fn is_path_inside_lab_root(path: &Path, workspace_root: &Path, lab_root: &Path) -> bool {
    let norm_p = resolve_normalized_against(&path.to_string_lossy(), workspace_root);
    let norm_lab = resolve_normalized_against(&lab_root.to_string_lossy(), workspace_root);
    is_norm_inside_lab(&norm_p, &norm_lab)
}

fn valid_lab_root(lab_gate: &LabGateConfig, workspace_root: &Path) -> Option<PathBuf> {
    let raw_root = lab_gate.root.as_deref()?;
    let abs_lab = if raw_root.is_absolute() {
        raw_root.to_path_buf()
    } else {
        workspace_root.join(raw_root)
    };
    if abs_lab.join(".forma-lab-home").is_file() {
        Some(abs_lab)
    } else {
        None
    }
}

fn extract_redirection_targets(raw: &str, dialect: Dialect) -> Vec<String> {
    let chars: Vec<char> = raw.chars().collect();
    let mut targets = Vec::new();
    let mut quote: Option<char> = None;
    let mut in_backtick = false;
    let mut i = 0usize;

    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if (ch == '\\' || (dialect == Dialect::PowerShell && ch == '`')) && next.is_some() {
                    i += 2;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                } else if ch == '>' {
                    if i > 0 && matches!(chars[i - 1], '=' | '-') {
                        i += 1;
                        continue;
                    }
                    if next == Some('&')
                        && chars.get(i + 2).is_some_and(|c| c.is_ascii_digit() || *c == '-')
                    {
                        i += 3;
                        continue;
                    }
                    let mut j = i + 1;
                    if chars.get(j) == Some(&'>') {
                        j += 1;
                    }
                    if chars.get(j) == Some(&'>') {
                        while j < chars.len() && chars[j] == '>' {
                            j += 1;
                        }
                        i = j;
                        continue;
                    }
                    if chars.get(j) == Some(&'|') {
                        j += 1;
                    }
                    while j < chars.len() && matches!(chars[j], ' ' | '\t') {
                        j += 1;
                    }
                    let rest: String = chars[j..].iter().collect();
                    let (words, _) = tokenize_words_with_meta(&rest, dialect);
                    if let Some(first) = words.first() {
                        if !first.is_empty() && !matches!(first.as_str(), "&" | ";" | "|") {
                            targets.push(first.clone());
                        }
                    }
                    i = j;
                    continue;
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if dialect == Dialect::PowerShell && next == Some('\'') {
                        i += 1;
                    } else {
                        quote = None;
                    }
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick, dialect) {
                    i += 1;
                } else if dialect == Dialect::PowerShell && ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
            }
        }
        i += 1;
    }
    targets
}

fn inspect_git_mutation(words: &[String], cmd_idx: usize) -> Option<(Option<&str>, bool)> {
    let args = &words[cmd_idx + 1..];
    let mut i = 0usize;
    let mut chdir: Option<&str> = None;
    while i < args.len() {
        let a = args[i].as_str();
        if a == "-C" && i + 1 < args.len() {
            chdir = Some(args[i + 1].as_str());
            i += 2;
            continue;
        }
        if matches!(a, "--git-dir" | "--work-tree" | "-c") && i + 1 < args.len() {
            i += 2;
            continue;
        }
        if a.starts_with('-') {
            i += 1;
            continue;
        }
        let is_mut = LAB_GIT_MUTATING_SUBS.contains(&a.to_ascii_lowercase().as_str());
        return Some((chdir, is_mut));
    }
    None
}

fn segment_targets_outside_lab(
    raw: &str,
    stripped: &str,
    words: &[String],
    heredocs: &[Heredoc],
    dialect: Dialect,
    workspace_root: &Path,
    lab_root: &Path,
) -> bool {
    for rt in extract_redirection_targets(raw, dialect) {
        if !is_inside_lab_root(&rt, workspace_root, lab_root) {
            return true;
        }
    }

    let Some(idx) = command_index(words) else {
        return false;
    };
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];

    if cmd == "git" {
        if let Some((chdir, is_mut)) = inspect_git_mutation(words, idx) {
            if is_mut {
                let effective = chdir
                    .map(|d| is_inside_lab_root(d, workspace_root, lab_root))
                    .unwrap_or_else(|| is_path_inside_lab_root(workspace_root, workspace_root, lab_root));
                if !effective {
                    return true;
                }
            }
        }
        return false;
    }

    if matches!(cmd.as_str(), "echo" | "printf" | "cat") && has_stripped_redirection(stripped) {
        // Redirection targets were checked above.
        return false;
    }

    if is_script_interpreter(&cmd) || matches!(cmd.as_str(), "sed" | "perl") {
        let mut scripts = Vec::new();
        if matches!(cmd.as_str(), "node" | "nodejs" | "bun") {
            scripts.extend(extract_node_eval_scripts(args));
        } else if is_python_cmd(&cmd) {
            scripts.extend(extract_python_eval_scripts(args));
        }
        for h in heredocs {
            scripts.push(h.body.clone());
        }
        let has_inline = !scripts.is_empty() || has_inplace_flag(args, &[]);
        if has_inline && !is_path_inside_lab_root(workspace_root, workspace_root, lab_root) {
            let any_inside = scripts.iter().any(|s| {
                s.split(|c: char| c.is_whitespace() || matches!(c, '"' | '\'' | '(' | ')' | ',' | ';'))
                    .any(|tok| !tok.is_empty() && is_inside_lab_root(tok, workspace_root, lab_root))
            });
            if !any_inside {
                return true;
            }
        }
        for s in &scripts {
            for tok in s.split(|c: char| c.is_whitespace() || matches!(c, '"' | '\'' | '(' | ')' | ',' | ';')) {
                if (tok.contains('/') || tok.contains('\\'))
                    && (has_drive_prefix(tok) || tok.starts_with('/') || tok.contains(".."))
                    && !is_inside_lab_root(tok, workspace_root, lab_root)
                {
                    return true;
                }
            }
        }
        if cmd == "sed" {
            for tok in args {
                if !tok.starts_with('-')
                    && !tok.starts_with("s/")
                    && !is_inside_lab_root(tok, workspace_root, lab_root)
                {
                    return true;
                }
            }
        }
        return false;
    }

    let mut path_args = Vec::new();
    let mut i = 0usize;
    while i < args.len() {
        let a = args[i].as_str();
        if a.eq_ignore_ascii_case("-value") || a.eq_ignore_ascii_case("-encoding") {
            i += 2;
            continue;
        }
        if a.starts_with('-') || is_cmd_switch(a) {
            i += 1;
            continue;
        }
        path_args.push(a);
        i += 1;
    }
    if path_args.is_empty() {
        return !is_path_inside_lab_root(workspace_root, workspace_root, lab_root);
    }
    path_args
        .into_iter()
        .any(|p| !is_inside_lab_root(p, workspace_root, lab_root))
}

fn check_shell_lab_gate(
    command: &str,
    dialect: Dialect,
    workspace_root: &Path,
    lab_gate: &LabGateConfig,
    vars: &mut BTreeMap<String, String>,
    depth: usize,
) -> Decision {
    if command.trim().is_empty() || depth > MAX_LEX_DEPTH {
        return Decision::allow();
    }

    let segments = split_segments_with_dialect(command, dialect);
    for (seg_idx, seg) in segments.iter().enumerate() {
        let (pre_words, _) = tokenize_words_with_meta(&seg.raw, dialect);
        record_segment_assignments(&pre_words, vars, dialect);

        let expanded_raw = expand_vars_in_segment(&seg.raw, vars, dialect);
        let (decoded_raw, decoded_unres) = decode_ansi_c_in_raw(&expanded_raw);
        let expanded_stripped = strip_quoted_for_dialect(&expanded_raw, dialect);
        let (words, unres_flags) = tokenize_words_with_meta(&expanded_raw, dialect);
        record_segment_assignments(&words, vars, dialect);

        if depth < MAX_LEX_DEPTH {
            for subcmd in unwrap_wrapper_commands(&expanded_raw, &words, dialect) {
                let mut sub_vars = vars.clone();
                let res = check_shell_lab_gate(
                    &subcmd.code,
                    subcmd.dialect,
                    workspace_root,
                    lab_gate,
                    &mut sub_vars,
                    depth + 1,
                );
                if !res.allow {
                    return res;
                }
            }
            for subcmd in extract_inline_subcommands(&expanded_raw, dialect) {
                let mut sub_vars = vars.clone();
                let res = check_shell_lab_gate(
                    &subcmd.code,
                    subcmd.dialect,
                    workspace_root,
                    lab_gate,
                    &mut sub_vars,
                    depth + 1,
                );
                if !res.allow {
                    return res;
                }
            }
            if !seg.heredocs.is_empty() {
                let cmd_opt = command_index(&words).map(|i| normalize_command_name(&words[i]));
                let next_cmd_opt = if seg.piped_to_next {
                    segments.get(seg_idx + 1).and_then(|ns| {
                        let (nw, _) = tokenize_words_with_meta(&ns.raw, dialect);
                        command_index(&nw).map(|i| normalize_command_name(&nw[i]))
                    })
                } else {
                    None
                };
                if let Some(hd_dialect) = cmd_opt
                    .as_deref()
                    .and_then(is_shell_interpreter)
                    .or_else(|| next_cmd_opt.as_deref().and_then(is_shell_interpreter))
                {
                    for hd in &seg.heredocs {
                        let mut sub_vars = vars.clone();
                        let res = check_shell_lab_gate(
                            &hd.body,
                            hd_dialect,
                            workspace_root,
                            lab_gate,
                            &mut sub_vars,
                            depth + 1,
                        );
                        if !res.allow {
                            return res;
                        }
                    }
                }
            }
        }

        let seg_for_write = ShellSegment {
            raw: expanded_raw.clone(),
            stripped: expanded_stripped.clone(),
            heredocs: seg.heredocs.clone(),
            piped_to_next: seg.piped_to_next,
            has_unresolvable_ansi_c: false,
        };
        let cmd_norm = command_index(&words).map(|i| normalize_command_name(&words[i]));
        let is_delete_verb = cmd_norm
            .as_deref()
            .is_some_and(|c| DELETE_VERBS.contains(&c) || LAB_EXTRA_MUTATION_VERBS.contains(&c));
        let is_git_mut = command_index(&words)
            .filter(|&i| normalize_command_name(&words[i]) == "git")
            .and_then(|i| inspect_git_mutation(&words, i))
            .is_some_and(|(_, is_mut)| is_mut);
        let has_unres = seg.has_unresolvable_ansi_c || decoded_unres || unres_flags.iter().any(|&f| f);
        let is_mutation = has_unres
            || is_write_segment_parsed(&seg_for_write, dialect)
            || is_delete_verb
            || is_git_mut
            || check_delete_segment(&words, workspace_root).is_some()
            || check_eval_destructive(&words, &seg.heredocs, workspace_root).is_some();

        if is_mutation {
            let Some(valid_lab) = valid_lab_root(lab_gate, workspace_root) else {
                return Decision::deny(
                    "lab-gate: FORMA_LAB_ROOT is missing or lacks .forma-lab-home marker (fail-closed)",
                );
            };
            if has_unres
                || segment_targets_outside_lab(
                    &decoded_raw,
                    &expanded_stripped,
                    &words,
                    &seg.heredocs,
                    dialect,
                    workspace_root,
                    &valid_lab,
                )
            {
                return Decision::deny("lab-gate: target path is outside FORMA_LAB_ROOT");
            }
        }
    }

    Decision::allow()
}

/// Preventive hygiene barrier for asset zones (pure, no filesystem access).
/// Denies backup/temp filenames inside asset folders unless routed through work/, forma-tmp, or .forma-lab-home.
pub fn check_hygiene_write(rel_path: &str) -> Option<String> {
    let norm = normalize_hygiene_path(rel_path);
    if norm.is_empty() {
        return None;
    }
    if norm.starts_with("work/")
        || norm.contains("/work/")
        || norm.contains("forma-tmp")
        || norm.contains(".forma-lab-home")
    {
        return None;
    }

    let in_asset_zone = norm.starts_with("assets/")
        || norm.starts_with("project/resources/")
        || norm.contains("/assets/");
    if !in_asset_zone {
        return None;
    }

    let filename = norm.rsplit('/').next().unwrap_or("");
    let forbidden = filename.ends_with(".bak")
        || filename.ends_with(".backup")
        || filename.ends_with(".orig")
        || filename.ends_with(".tmp")
        || filename.ends_with(".zip")
        || filename.ends_with(".tar")
        || filename.ends_with(".tar.gz")
        || filename.ends_with(".7z")
        || filename.ends_with(".rar")
        || filename.contains("_backup")
        || filename.contains("_old");
    if forbidden {
        return Some(
            "Hygiene barrier: backup/archive/temp files are forbidden in asset folders; write to project/cards/<card>/work/ or R:/forma-tmp/ instead."
                .to_string(),
        );
    }
    None
}

fn normalize_hygiene_path(raw: &str) -> String {
    raw.trim()
        .replace('\\', "/")
        .to_ascii_lowercase()
        .trim_start_matches("./")
        .to_string()
}

/// Match a hygiene exception pattern against a relative path.
/// Both sides are normalized to lowercase POSIX `/` with leading `./` stripped.
/// Supports exact path match and glob wildcards (`*` matches non-`/`, `**` matches any chars).
pub fn hygiene_exception_matches(pattern: &str, rel_path: &str) -> bool {
    let pat = normalize_hygiene_path(pattern);
    let path = normalize_hygiene_path(rel_path);
    if pat.is_empty() || path.is_empty() {
        return false;
    }
    if pat == path {
        return true;
    }
    let p = pat.as_bytes();
    let s = path.as_bytes();
    let plen = p.len();
    let slen = s.len();
    let mut prev = vec![false; slen + 1];
    let mut curr = vec![false; slen + 1];
    prev[0] = true;
    let mut i = 0;
    while i < plen {
        if p[i] == b'*' {
            let is_double = i + 1 < plen && p[i + 1] == b'*';
            let step = if is_double { 2 } else { 1 };
            curr[0] = prev[0];
            for j in 1..=slen {
                if is_double {
                    curr[j] = prev[j] || curr[j - 1];
                } else {
                    curr[j] = prev[j] || (curr[j - 1] && s[j - 1] != b'/');
                }
            }
            std::mem::swap(&mut prev, &mut curr);
            curr.fill(false);
            i += step;
        } else {
            curr[0] = false;
            let ch = p[i];
            for j in 1..=slen {
                curr[j] = prev[j - 1] && s[j - 1] == ch;
            }
            std::mem::swap(&mut prev, &mut curr);
            curr.fill(false);
            i += 1;
        }
    }
    prev[slen]
}

/// Preventive hygiene barrier for asset zones with optional dynamic exceptions
/// loaded from `<root>/project/config/HYGIENE.json`.
/// Fail-safe: any I/O or JSON error keeps the block active.
pub fn check_hygiene_write_with_root(rel_path: &str, root: Option<&Path>) -> Option<String> {
    let reason = check_hygiene_write(rel_path)?;
    let Some(root_path) = root else {
        return Some(reason);
    };
    let hygiene_path = root_path.join("project").join("config").join("HYGIENE.json");
    let raw = match fs::read_to_string(&hygiene_path) {
        Ok(s) => s,
        Err(_) => return Some(reason),
    };
    let parsed = match json::parse(&raw) {
        Ok(v) => v,
        Err(_) => return Some(reason),
    };
    if let Some(exceptions) = parsed.get("exceptions").and_then(|v| v.as_arr()) {
        for item in exceptions {
            if let Some(pat) = item.as_str() {
                if hygiene_exception_matches(pat, rel_path) {
                    return None;
                }
            }
        }
    }
    Some(reason)
}

pub fn guard_payload(payload: &Json, root: &Path, allow_consume_unlock: bool) -> Decision {
    let lab_gate = LabGateConfig::from_env();
    guard_payload_with_lab(payload, root, allow_consume_unlock, &lab_gate)
}

pub fn guard_payload_with_lab(
    payload: &Json,
    root: &Path,
    allow_consume_unlock: bool,
    lab_gate: &LabGateConfig,
) -> Decision {
    let (tool_name, args) = normalize_call(payload);
    let tool = tool_name.to_ascii_lowercase();
    let agent = agent_type_of(payload, args);
    let run_agent = is_run_agent(&agent);
    let kit_agent = is_kit_agent(&agent);
    let core_agent = is_core_agent(&agent);
    let verifier_agent = is_verifier_agent(&agent);
    let helper_name = canonical_helper_name(&agent);
    let sanctioned_by_field = is_sanctioned_by_field(payload, args);
    let marker_active = allow_consume_unlock && unlock_active(root);
    let mut used_unlock = false;

    if SHELL_TOOLS.contains(&tool.as_str()) {
        let command = arg_by_keys(args, COMMAND_KEYS);
        if command.is_empty() {
            return Decision::allow();
        }
        let dialect = infer_dialect(&tool);
        if lab_gate.enabled {
            let mut lab_vars = BTreeMap::new();
            let lab_res = check_shell_lab_gate(&command, dialect, root, lab_gate, &mut lab_vars, 0);
            if !lab_res.allow {
                return lab_res;
            }
        }
        let persistent_shell = is_persistent_shell(payload, &tool);
        let ctx = ShellCtx {
            root,
            run_agent,
            kit_agent,
            core_agent,
            verifier_agent,
            helper_name,
            sanctioned_by_field,
            marker_active,
            dialect,
            persistent_shell,
            in_subshell: false,
        };
        let mut vars = BTreeMap::new();
        let decision = check_shell_command(&command, &ctx, &mut used_unlock, &mut vars, 0);
        if decision.allow && used_unlock && !sanctioned_by_field && allow_consume_unlock {
            consume_unlock(root);
        }
        return decision;
    }

    if READ_TOOLS.contains(&tool.as_str()) {
        if run_agent {
            let target = arg_by_keys(args, PATH_KEYS);
            let rel = rel_of(&target, root);
            if let Some(card_id) = extract_card_id_from_feature_file(&rel) {
                let task_clean_rel = format!("project/cards/{card_id}/work/task-clean.md");
                let task_clean_abs = root
                    .join("project")
                    .join("cards")
                    .join(&card_id)
                    .join("work")
                    .join("task-clean.md");
                if task_clean_abs.exists() {
                    return Decision::deny(format!(
                        "Run gets a clean card without past failure history: {task_clean_rel} exists for {card_id}. Read {task_clean_rel} instead of {rel}."
                    ));
                }
            }
        }
        return Decision::allow();
    }

    if lab_gate.enabled && is_lab_file_mutation_tool(&tool) {
        let Some(valid_lab) = valid_lab_root(lab_gate, root) else {
            return Decision::deny(
                "lab-gate: FORMA_LAB_ROOT is missing or lacks .forma-lab-home marker (fail-closed)",
            );
        };
        let target = arg_by_keys(args, PATH_KEYS);
        if target.trim().is_empty() || !is_inside_lab_root(&target, root, &valid_lab) {
            let shown = if target.trim().is_empty() {
                "(no path)"
            } else {
                target.trim()
            };
            return Decision::deny(format!(
                "lab-gate: target path is outside FORMA_LAB_ROOT ({shown})"
            ));
        }
    }

    if !FILE_TOOLS.contains(&tool.as_str()) {
        return Decision::allow();
    }

    let target = arg_by_keys(args, PATH_KEYS);
    let rel = rel_of(&target, root);

    if !rel.is_empty() && is_write_law_path(&rel, root) {
        if sanctioned_by_field {
            // Explicitly sanctioned.
        } else if marker_active {
            used_unlock = true;
        } else {
            return Decision::deny(format!(
                "Writing {rel} is frozen until human confirmation (write law). Denied without sanction or one-time unlock marker."
            ));
        }
    }

    if verifier_agent && !is_verifier_allowed_write_path(&target, root) {
        let shown = if rel.is_empty() { "(no path)" } else { rel.as_str() };
        return Decision::deny(format!(
            "Executor ({agent}) writes only inside project/cards/card-NNN/work/, R:/forma-tmp/, .forma/living/core-*.json, or graphify-out/: {shown} is denied."
        ));
    }

    if run_agent && !rel.is_empty() && is_material_outside_card(&rel) {
        return Decision::deny(format!(
            "Run writes card material only under project/cards/card-NNN/: {rel} is outside it."
        ));
    }

    if run_agent && !rel.is_empty() && is_card_dir_rel(&rel) {
        if has_status_done(args) {
            return Decision::deny(format!(
                "Run confirms nothing: moving {rel} into done is the receiving node's decision, never the doer's."
            ));
        }
        return Decision::deny(format!(
            "Run does not write cards directly: {rel} goes through new-card.cjs / card-move.cjs."
        ));
    }

    if kit_agent && !rel.is_empty() && is_product_path(&rel, root) {
        return Decision::deny(format!(
            "Kit does not edit product code: {rel} is outside the kit scope."
        ));
    }

    if kit_agent && !rel.is_empty() && is_kit_forbidden_protocol_path(&rel, root) {
        return Decision::deny(format!(
            "Kit in Epic 3 only creates/extends Run roles in agents-canon/run/ or project/extensions/*/agents/run/: {rel} is outside Epic 3 Kit scope."
        ));
    }

    if core_agent && !rel.is_empty() && is_product_path(&rel, root) {
        return Decision::deny(format!(
            "Core audits cycle balance and systemic order; it does not edit product code: {rel}."
        ));
    }

    if let Some(helper) = helper_name {
        if !verifier_agent {
            if helper == "plumb" && !is_plumb_allowed_write_path(&target, root) {
                let shown = if rel.is_empty() { "(no path)" } else { rel.as_str() };
                return Decision::deny(format!(
                    "Helper (plumb) is a read-only role-matching gateway and writes only inside project/cards/card-NNN/work/, R:/forma-tmp/, or .forma/living/: {shown} is denied."
                ));
            }
            if !rel.is_empty() && is_card_dir_rel(&rel) {
                return Decision::deny(format!(
                    "Helper ({helper}) does not write cards directly: {rel} goes through new-card.cjs / card-move.cjs."
                ));
            }
            let allowed_res = helper == "asset-describer" && is_resources_path(&rel, root);
            if !rel.is_empty() && !allowed_res && is_product_path(&rel, root) {
                return Decision::deny(format!(
                    "Helper ({helper}) does not edit product code: {rel}."
                ));
            }
        }
    }

    if !rel.is_empty() {
        if let Some(reason) = check_hygiene_write_with_root(&rel, Some(root)) {
            return Decision::deny(reason);
        }
    }

    if !is_credential_allowed_target(&rel) {
        let content = extract_write_content(args);
        if !content.is_empty() {
            let hits = scan_secrets(&content);
            if !hits.is_empty() {
                let shown = if rel.is_empty() { "file" } else { rel.as_str() };
                return Decision::deny(format!(
                    "Blocked write to {shown}: detected {} credential value(s) ({}) outside allowed places (.env, .env.example, project/VARS/credentials.md). Secret values are not printed; use references by name instead.",
                    hits.len(),
                    hits.join(", ")
                ));
            }
        }
    }

    if used_unlock && !sanctioned_by_field && allow_consume_unlock {
        consume_unlock(root);
    }
    Decision::allow()
}

// ---- Unit tests ---------------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn parse_call(s: &str) -> Json {
        json::parse(s).expect("valid test json")
    }

    fn temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = env::temp_dir().join(format!("forma_guard_test_{label}_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn shell_call(agent: &str, cmd: &str) -> Json {
        let mut args = BTreeMap::new();
        args.insert("CommandLine".to_string(), Json::Str(cmd.to_string()));
        let mut tc = BTreeMap::new();
        tc.insert("name".to_string(), Json::Str("run_command".to_string()));
        tc.insert("args".to_string(), Json::Obj(args));
        let mut root = BTreeMap::new();
        root.insert("agent_type".to_string(), Json::Str(agent.to_string()));
        root.insert("toolCall".to_string(), Json::Obj(tc));
        Json::Obj(root)
    }

    fn file_call(agent: &str, tool: &str, path: &str, content: &str) -> Json {
        let mut args = BTreeMap::new();
        args.insert("Path".to_string(), Json::Str(path.to_string()));
        args.insert("Content".to_string(), Json::Str(content.to_string()));
        let mut tc = BTreeMap::new();
        tc.insert("name".to_string(), Json::Str(tool.to_string()));
        tc.insert("args".to_string(), Json::Obj(args));
        let mut root = BTreeMap::new();
        root.insert("agent_type".to_string(), Json::Str(agent.to_string()));
        root.insert("toolCall".to_string(), Json::Obj(tc));
        Json::Obj(root)
    }

    #[test]
    fn strip_quoted_bash_and_powershell_escapes() {
        assert_eq!(strip_quoted("echo \"A -> B\" GOAL.md"), "echo \"\" GOAL.md");
        assert_eq!(strip_quoted("echo 'it''s > ok' file"), "echo '' file");
        assert_eq!(strip_quoted("echo 'D:\\dir\\' > out"), "echo '' > out");
        assert_eq!(strip_quoted("echo \"say \\\"hi > x\\\"\" ok"), "echo \"\" ok");
        assert_eq!(strip_quoted("echo \"ps `\"hi ; rm`\"\" ok"), "echo \"\" ok");
        assert_eq!(
            strip_quoted("node -e \"const s = `hi`\" && echo \"tail\""),
            "node -e \"\" && echo \"\""
        );
        assert_eq!(
            strip_quoted("node -e \"const s = `a` + `b`\" && echo \"tail\""),
            "node -e \"\" && echo \"\""
        );
        assert_eq!(
            strip_quoted("node -e \"const s = ``\" && echo \"tail\""),
            "node -e \"\" && echo \"\""
        );
        assert_eq!(
            strip_quoted("node -e \"const s = \\`hi\\`\" && echo \"tail\""),
            "node -e \"\" && echo \"\""
        );
        assert_eq!(
            strip_quoted("echo \"`foo`\" ; rm -rf .forma"),
            "echo \"\" ; rm -rf .forma"
        );
    }

    #[test]
    fn split_segments_respects_quotes_and_noclobber() {
        let segs = split_segments("echo \"a; b && c | d\" && ls || echo 'e;f'; cat >| out.txt\npwd");
        assert_eq!(segs.len(), 5);
        assert_eq!(segs[0].raw, "echo \"a; b && c | d\" ");
        assert_eq!(segs[1].raw, " ls ");
        assert_eq!(segs[2].raw, " echo 'e;f'");
        assert_eq!(segs[3].raw, " cat >| out.txt");
        assert_eq!(segs[4].raw, "pwd");

        let backtick_segs = split_segments("node -e \"const s = `hi`\" && echo \"tail\"");
        assert_eq!(backtick_segs.len(), 2);
        assert_eq!(backtick_segs[0].stripped, "node -e \"\" ");
        assert_eq!(backtick_segs[1].stripped, " echo \"\"");
    }

    #[test]
    fn has_unquoted_redirection_cases() {
        assert!(!has_unquoted_redirection("echo \"A -> B\" GOAL.md"));
        assert!(!has_unquoted_redirection("echo 'a >> b' GOAL.md"));
        assert!(!has_unquoted_redirection("cargo test 2>&1"));
        assert!(!has_unquoted_redirection("cmd 1>&2"));
        assert!(!has_unquoted_redirection("echo x >= y"));
        assert!(!has_unquoted_redirection("echo x => y"));
        assert!(!has_unquoted_redirection("echo x -> y"));
        assert!(!has_unquoted_redirection(
            "node -e \"const fs=require('fs'); const t=fs.readFileSync('AGENTS.md','utf8'); console.log([1,2].reduce((s,x)=>s+x,0))\""
        ));
        assert!(has_unquoted_redirection("echo x > GOAL.md"));
        assert!(has_unquoted_redirection("echo x >> GOAL.md"));
        assert!(has_unquoted_redirection("echo x >| GOAL.md"));
        assert!(has_unquoted_redirection("echo x 1> out.txt"));
        assert!(has_unquoted_redirection("echo x 2> err.txt"));
        assert!(has_unquoted_redirection("cmd 2>&1 > out.txt"));
    }

    #[test]
    fn is_write_segment_command_position_only() {
        assert!(!is_write_segment("echo rm -rf .forma"));
        assert!(!is_write_segment("grep -n touch src/main.rs"));
        assert!(!is_write_segment("sed 's/a/b/' file.txt"));
        assert!(!is_write_segment("node script.js"));
        assert!(!is_write_segment("python3 -m unittest"));
        assert!(!is_write_segment("node -e \"process.exit(0)\""));
        assert!(!is_write_segment("python3 -c \"print(1)\""));
        assert!(!is_write_segment(
            "node -e \"const fs=require('fs'); const t=fs.readFileSync('AGENTS.md','utf8'); console.log([1,2].reduce((s,x)=>s+x,0))\""
        ));
        assert!(!is_write_segment("python3 -c \"print(open('AGENTS.md', 'r').read())\""));
        assert!(!is_write_segment("python -c \"print(open('AGENTS.md').read())\""));
        assert!(is_write_segment("rm -rf tmp"));
        assert!(is_write_segment("FOO=1 mv a b"));
        assert!(is_write_segment("sed -i 's/a/b/' file.txt"));
        assert!(is_write_segment("perl -pi -e 's/a/b/' file.txt"));
        assert!(is_write_segment("node -e \"require('fs').writeFileSync('a.txt','x')\""));
        assert!(is_write_segment("node --eval=\"require('fs').rmSync('a.txt')\""));
        assert!(is_write_segment("node -e \"require('fs').promises.write('a.txt','x')\""));
        assert!(is_write_segment("node -e \"require('fs').promises.rm('a.txt')\""));
        assert!(is_write_segment("python -c \"open('a.txt', 'w').write('x')\""));
        assert!(is_write_segment("python3 -c \"open('a.txt', \\\"a\\\").write('x')\""));
        assert!(is_write_segment("python3 -c \"open('a.txt', mode='a').write('x')\""));
        assert!(is_write_segment("python3 -c \"Path('a.txt').write_text('x')\""));
        assert!(is_write_segment("python3 -c \"import os; os.remove('a.txt')\""));
        assert!(is_write_segment("python3 -c \"import shutil; shutil.rmtree('tmp')\""));
        assert!(is_write_segment("Set-Content -Path a.txt -Value hi"));
        assert!(is_write_segment("Remove-Item a.txt"));
        assert!(is_write_segment("echo hi > a.txt"));
    }

    #[test]
    fn inline_eval_readonly_allowed_and_writes_denied_by_guard() {
        let root = Path::new("D:/workspace");
        let ro_node = guard_payload(
            &shell_call(
                "run",
                "node -e \"const fs=require('fs'); const t=fs.readFileSync('AGENTS.md','utf8'); console.log([1,2].reduce((s,x)=>s+x,0))\"",
            ),
            root,
            false,
        );
        assert!(ro_node.allow, "unexpected deny: {:?}", ro_node.reason);

        let ro_node_tpl = guard_payload(
            &shell_call(
                "run",
                "node -e \"const fs=require('fs'); const t=fs.readFileSync('AGENTS.md','utf8'); console.log(`len=${t.length}`)\" && echo \"ok\"",
            ),
            root,
            false,
        );
        assert!(ro_node_tpl.allow, "unexpected deny: {:?}", ro_node_tpl.reason);

        let ro_py = guard_payload(
            &shell_call("run", "python3 -c \"print(open('GOAL.md', 'r').read())\""),
            root,
            false,
        );
        assert!(ro_py.allow, "unexpected deny: {:?}", ro_py.reason);

        let rw_node = guard_payload(
            &shell_call("run", "node -e \"require('fs').writeFileSync('AGENTS.md','x')\""),
            root,
            false,
        );
        assert!(!rw_node.allow);

        let rw_py = guard_payload(
            &shell_call("run", "python -c \"open('GOAL.md', 'w').write('x')\""),
            root,
            false,
        );
        assert!(!rw_py.allow);
    }

    #[test]
    fn quoted_arrow_goal_md_allowed() {
        let root = Path::new("D:/workspace");
        let d = guard_payload(&shell_call("intent", "echo \"A -> B\" GOAL.md"), root, false);
        assert!(d.allow, "unexpected deny: {:?}", d.reason);
        let d2 = guard_payload(&shell_call("intent", "echo 'A -> B | C; D' GOAL.md"), root, false);
        assert!(d2.allow, "unexpected deny: {:?}", d2.reason);
    }

    #[test]
    fn redirection_to_goal_md_denied() {
        let root = Path::new("D:/workspace");
        for cmd in [
            "echo x > GOAL.md",
            "echo x >> AGENTS.md",
            "echo x >| protected-paths.json",
            "echo x 1> CLAUDE.md",
            "echo x 2> GOAL.md",
            "echo ok; echo x > GOAL.md",
        ] {
            let d = guard_payload(&shell_call("intent", cmd), root, false);
            assert!(!d.allow, "expected deny for: {cmd}");
        }
    }

    #[test]
    fn file_write_law_denied_and_read_allowed() {
        let root = Path::new("D:/workspace");
        for path in [
            "GOAL.md",
            "AGENTS.md",
            "CLAUDE.md",
            "protected-paths.json",
            "D:/workspace/sub/GOAL.md",
        ] {
            let d = guard_payload(&file_call("intent", "write_file", path, "x"), root, false);
            assert!(!d.allow, "expected deny writing {path}");
        }
        let read = guard_payload(&file_call("intent", "read_file", "GOAL.md", ""), root, false);
        assert!(read.allow);
    }

    #[test]
    fn delete_guard_denies_protected_and_allows_safe() {
        let root = Path::new("D:/workspace");
        for cmd in [
            "rm -rf .forma",
            "rm -rf .claude",
            "rm -rf .agents",
            "rm -rf .codex",
            "rm -rf .devtool",
            "del AGENTS.md",
            "erase PROJECT.md",
            "Remove-Item GOAL.md",
            "mv protected-paths.json /tmp/x",
            "git clean -fd",
            "find .devtool -delete",
            "rm -rf *",
        ] {
            let d = guard_payload(&shell_call("intent", cmd), root, false);
            assert!(!d.allow, "expected delete guard deny for: {cmd}");
        }
        for cmd in [
            "echo \"rm -rf .forma\"",
            "git clean -nfd",
            "rm -rf build/cache",
            "node .forma/board/card-move.cjs --id card-001 --to review",
        ] {
            let d = guard_payload(&shell_call("intent", cmd), root, false);
            assert!(d.allow, "unexpected deny for: {cmd} ({:?})", d.reason);
        }
    }

    #[test]
    fn delete_unlock_marker_allows_once_and_consumes() {
        let dir = temp_dir("unlock");
        let marker = dir.join(".forma").join(".delete-unlock");
        fs::create_dir_all(marker.parent().unwrap()).unwrap();
        fs::write(&marker, "once").unwrap();

        let d1 = guard_payload(&shell_call("intent", "rm -rf .forma"), &dir, true);
        assert!(d1.allow, "first call should be unlocked");
        assert!(!marker.exists(), "marker must be consumed once");

        let d2 = guard_payload(&shell_call("intent", "rm -rf .forma"), &dir, true);
        assert!(!d2.allow, "second call must be denied");

        // Marker is not consumed when a different rule denies the call.
        fs::write(&marker, "once").unwrap();
        let d3 = guard_payload(
            &shell_call("run", "rm -rf .forma && echo x > .devtool/features/card-1.md"),
            &dir,
            true,
        );
        assert!(!d3.allow);
        assert!(marker.exists(), "marker must stay when call is denied");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn direct_agent_cli_denied_vs_probes_and_dispatcher_allowed() {
        let root = Path::new("D:/workspace");
        for cmd in [
            "opencode run \"hello\"",
            "claude -p \"hello\"",
            "claude --print \"hello\"",
            "claude -p \"use dispatch-node.cjs\"",
            "opencode run \"see .forma/scripts/dispatch-node.cjs\"",
            "node -e \"console.log('dispatch-node.cjs')\" && claude -p \"hi\"",
            "qwen \"hello\"",
            "codex exec \"hello\"",
            "codex \"hello\"",
            "\"C:/bin/opencode.exe\" run \"hello\"",
        ] {
            let d = guard_payload(&shell_call("intent", cmd), root, false);
            assert!(!d.allow, "expected CLI deny for: {cmd}");
        }
        for cmd in [
            "opencode --version",
            "opencode models",
            "opencode --help",
            "claude --help",
            "claude auth status",
            "qwen --version",
            "codex --version",
            "node .forma/scripts/dispatch-node.cjs --node Run --cli opencode",
            "timeout 60 node .forma/scripts/dispatch-node.cjs --node Run --cli claude",
            "grep -n \"opencode run\" README.md",
            "echo \"claude -p test\"",
        ] {
            let d = guard_payload(&shell_call("intent", cmd), root, false);
            assert!(d.allow, "unexpected deny for: {cmd} ({:?})", d.reason);
        }
    }

    #[test]
    fn kit_product_path_denied_and_bookkeeping_allowed() {
        let root = Path::new("D:/workspace");
        let d1 = guard_payload(
            &file_call("kit", "write_file", "project/src/app.rs", "fn main(){}"),
            root,
            false,
        );
        assert!(!d1.allow);
        let d2 = guard_payload(
            &shell_call("kit-sub", "echo x > project/src/app.rs"),
            root,
            false,
        );
        assert!(!d2.allow);
        let d3 = guard_payload(
            &file_call("kit", "write_file", "project/config/models.json", "{}"),
            root,
            false,
        );
        assert!(d3.allow);
        let d4 = guard_payload(
            &file_call("kit", "write_file", "project/cards/card-001/notes.md", "ok"),
            root,
            false,
        );
        assert!(d4.allow);
        let d5 = guard_payload(
            &file_call("toolkit", "write_file", "project/src/app.rs", "ok"),
            root,
            false,
        );
        assert!(d5.allow, "toolkit must not match kit role");
    }

    #[test]
    fn verifier_write_denied_outside_work_and_ram_disk() {
        let root = Path::new("D:/workspace");
        for bad in [
            "src/lib.rs",
            ".forma/protocol/AGENTS.md",
            "GOAL.md",
            ".devtool/features/card-001.md",
            "project/cards/card-001/notes.md",
            "R:/forma-tmp/../../escape.txt",
            "project/cards/card-001/work/../../../escape.txt",
            "project/cards/card-001/work",
            ".forma/living/other.json",
            ".forma/living/core-.json",
            ".forma/living/core-sub/bad.json",
            ".forma/living/../scripts/core-bad.json",
            "graphify-out/../src/lib.rs",
            "graphify-out",
        ] {
            for agent in ["executor", "verifier", "test-executor", "extractor"] {
                let d = guard_payload(&file_call(agent, "write_file", bad, "x"), root, false);
                assert!(!d.allow, "expected {agent} deny for {bad}");
            }
        }
        let d_te = guard_payload(
            &file_call("test-executor", "edit_file", "src/main.rs", "x"),
            root,
            false,
        );
        assert!(!d_te.allow);
        for ok in [
            "project/cards/card-001/work/report.md",
            "R:/forma-tmp/w3-1/out.log",
            "D:/workspace/project/cards/card-042/work/check.txt",
            ".forma/living/core-dossier-protocol.json",
            ".forma/living/core-precheck-protocol.json",
            "graphify-out/.graphify_chunk_01.json",
            "graphify-out/sub/graph.json",
        ] {
            for agent in ["executor", "verifier", "test-executor", "extractor"] {
                let d = guard_payload(&file_call(agent, "write_file", ok, "x"), root, false);
                assert!(d.allow, "unexpected {agent} deny for {ok}: {:?}", d.reason);
            }
        }
    }

    #[test]
    fn run_blocks_direct_card_writes_and_done_moves() {
        let root = Path::new("D:/workspace");
        let d1 = guard_payload(
            &file_call("run-rust", "write_file", ".devtool/features/card-001.md", "status: in_progress"),
            root,
            false,
        );
        assert!(!d1.allow);
        let d2 = guard_payload(
            &file_call("run", "edit_file", ".devtool/features/card-001.md", "status: \"done\""),
            root,
            false,
        );
        assert!(!d2.allow);
        assert!(d2.reason.unwrap().contains("done"));
        let d3 = guard_payload(
            &shell_call("run", "node .forma/board/card-move.cjs --id card-001 --to done"),
            root,
            false,
        );
        assert!(!d3.allow);
        for agent in ["run", "run-rust", "executor", "verifier", "test-executor", "extractor"] {
            for target in ["done", "close", "accept", "core-close"] {
                let cmd1 = format!("node .forma/board/card-move.cjs --id card-001 --to {target}");
                let cmd2 = format!("node .forma/board/card-move.cjs --id card-001 --to=\"{target}\"");
                assert!(
                    !guard_payload(&shell_call(agent, &cmd1), root, false).allow,
                    "expected deny for {agent} {cmd1}"
                );
                assert!(
                    !guard_payload(&shell_call(agent, &cmd2), root, false).allow,
                    "expected deny for {agent} {cmd2}"
                );
            }
            assert!(
                guard_payload(
                    &shell_call(agent, "node .forma/board/card-move.cjs --id card-001 --to review"),
                    root,
                    false
                )
                .allow
            );
        }
        assert!(
            guard_payload(
                &shell_call("intent", "node .forma/board/card-move.cjs --id card-001 --to core-close"),
                root,
                false
            )
            .allow
        );
        let d4 = guard_payload(
            &file_call("run", "write_file", "project/cards/loose.md", "bad"),
            root,
            false,
        );
        assert!(!d4.allow);
        let d5 = guard_payload(
            &file_call("run", "write_file", "project/cards/card-001/work/out.txt", "ok"),
            root,
            false,
        );
        assert!(d5.allow);
        let d6 = guard_payload(
            &file_call("run", "write_file", "project/cards/README.md", "ok"),
            root,
            false,
        );
        assert!(d6.allow);
        let d7 = guard_payload(
            &file_call("running", "write_file", ".devtool/features/card-001.md", "ok"),
            root,
            false,
        );
        assert!(d7.allow, "running must not match run role");
    }

    #[test]
    fn run_read_card_denied_when_task_clean_exists() {
        let dir = temp_dir("task_clean");
        let clean = dir
            .join("project")
            .join("cards")
            .join("card-042")
            .join("work")
            .join("task-clean.md");
        fs::create_dir_all(clean.parent().unwrap()).unwrap();
        fs::write(&clean, "clean task").unwrap();

        let d_run = guard_payload(
            &file_call("run", "read_file", ".devtool/features/card-042-sample.md", ""),
            &dir,
            false,
        );
        assert!(!d_run.allow);
        assert!(d_run.reason.unwrap().contains("task-clean.md"));

        let d_clean = guard_payload(
            &file_call("run", "read_file", "project/cards/card-042/work/task-clean.md", ""),
            &dir,
            false,
        );
        assert!(d_clean.allow);

        let d_intent = guard_payload(
            &file_call("intent", "read_file", ".devtool/features/card-042-sample.md", ""),
            &dir,
            false,
        );
        assert!(d_intent.allow);

        let d_no_clean = guard_payload(
            &file_call("run", "read_file", ".devtool/features/card-099-other.md", ""),
            &dir,
            false,
        );
        assert!(d_no_clean.allow);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn pretooluse_secret_guard_denies_without_leaking() {
        let root = Path::new("D:/workspace");
        let baits = vec![
            format!("{}{}", "sk-or-v1-", "0123456789abcdef0123456789abcdef"),
            format!("{}{}", "sk-", "AbCdEf1234567890GhIjKlMnOpQr"),
            format!("{}{}", "ghp_", "0123456789abcdefGHIJKLMNOPQR12345678"),
            format!("{}{}", "github_pat_", "11ABCDEF0_0123456789abcdefghij"),
            format!("{}{}", "AKIA", "0123456789ABCDEF"),
            format!("{}RSA PRIVATE KEY{}abc", "-----BEGIN ", "-----"),
        ];
        for secret in &baits {
            let d = guard_payload(&file_call("run", "write_file", "src/cfg.rs", secret), root, false);
            assert!(!d.allow, "expected secret deny");
            let reason = d.reason.unwrap();
            assert!(!reason.contains(secret.as_str()), "secret leaked in reason!");
        }

        // Edits array replacement text is also scanned.
        let edit_payload = parse_call(&format!(
            r#"{{"agent_type":"run","toolCall":{{"name":"edit_file","args":{{"Path":"src/a.rs","Edits":[{{"Target":"old","Replacement":"key={}{}"}}]}}}}}}"#,
            "ghp_", "99887766554433221100aabbccddeeff1122"
        ));
        let d_edit = guard_payload(&edit_payload, root, false);
        assert!(!d_edit.allow);
        assert!(!d_edit.reason.unwrap().contains("99887766554433221100"));
    }

    #[test]
    fn pretooluse_secret_guard_allows_allowed_targets_and_refs() {
        let root = Path::new("D:/workspace");
        let secret = format!("{}{}", "sk-or-v1-", "0123456789abcdef0123456789abcdef");
        for allowed in [
            ".env",
            ".env.example",
            "project/VARS/credentials.md",
            "VARS/credentials.md",
        ] {
            let d = guard_payload(&file_call("intent", "write_file", allowed, &secret), root, false);
            assert!(d.allow, "expected allow for {allowed}");
        }
        let d_ref = guard_payload(
            &file_call(
                "run",
                "write_file",
                "src/cfg.rs",
                "let k = [[api_key]]; // sk-your-key-here-please-replace MY_API_KEY",
            ),
            root,
            false,
        );
        assert!(d_ref.allow);

        // Removing a secret via Target with clean Replacement is allowed.
        let clean_edit = parse_call(&format!(
            r#"{{"agent_type":"run","toolCall":{{"name":"edit_file","args":{{"Path":"src/a.rs","Target":"{}{}" ,"Replacement":"env::var(\"API_KEY\")"}}}}}}"#,
            "AKIA", "0123456789ABCDEF"
        ));
        assert!(guard_payload(&clean_edit, root, false).allow);
    }

    #[test]
    fn claude_payload_shape_and_nested_shell_unwrap() {
        let root = Path::new("D:/workspace");
        let claude = parse_call(
            r#"{"agent_type":"kit","tool_name":"Write","tool_input":{"file_path":"project/src/x.rs","content":"x"}}"#,
        );
        assert!(!guard_payload(&claude, root, false).allow);

        let cmd_del = guard_payload(&shell_call("intent", "cmd /c del .forma"), root, false);
        assert!(!cmd_del.allow);

        let bash_rm = guard_payload(&shell_call("intent", "bash -c \"rm -rf .devtool\""), root, false);
        assert!(!bash_rm.allow);

        let ps_ok = guard_payload(
            &shell_call("intent", "powershell -Command \"echo 'A -> B' GOAL.md\""),
            root,
            false,
        );
        assert!(ps_ok.allow, "unexpected deny: {:?}", ps_ok.reason);

        let cmd_ok = guard_payload(
            &shell_call("intent", "cmd /c echo \"A -> B\" GOAL.md"),
            root,
            false,
        );
        assert!(cmd_ok.allow, "unexpected deny: {:?}", cmd_ok.reason);
    }

    #[test]
    fn decision_json_serialization_is_strict() {
        let allow_json = Decision::allow().to_json_string();
        assert_eq!(allow_json, r#"{"decision":"allow"}"#);
        let deny_json = Decision::deny("bad \"quote\" \\ line\n2").to_json_string();
        let parsed = json::parse(&deny_json).expect("valid json");
        assert_eq!(parsed.get("decision").and_then(|v| v.as_str()), Some("deny"));
        assert_eq!(
            parsed.get("reason").and_then(|v| v.as_str()),
            Some("bad \"quote\" \\ line\n2")
        );
    }

    fn shell_call_tool(agent: &str, tool: &str, cmd: &str) -> Json {
        let mut args = BTreeMap::new();
        args.insert("command".to_string(), Json::Str(cmd.to_string()));
        let mut tc = BTreeMap::new();
        tc.insert("name".to_string(), Json::Str(tool.to_string()));
        tc.insert("args".to_string(), Json::Obj(args));
        let mut root = BTreeMap::new();
        root.insert("agent_type".to_string(), Json::Str(agent.to_string()));
        root.insert("toolCall".to_string(), Json::Obj(tc));
        Json::Obj(root)
    }

    #[test]
    fn ansi_c_quoting_decodes_and_fails_closed() {
        let root = Path::new("D:/workspace");
        for cmd in [
            "$'\\x72\\x6d' -rf .forma",
            "$'\\0162\\0155' -rf .devtool",
            "$'\\u0072\\u006d' -rf .claude",
            "rm -rf $'\\x2e\\x66\\x6f\\x72\\x6d\\x61'",
            "echo x > $'\\x47\\x4f\\x41\\x4c.md'",
            "$'\\q' -rf .forma",
            "$'\\xZZ' AGENTS.md",
        ] {
            let d = guard_payload(&shell_call_tool("intent", "bash", cmd), root, false);
            assert!(!d.allow, "expected ANSI-C deny for: {cmd}");
        }
        for ok in [
            "echo $'hello\\nworld\\t!'",
            "printf '%s\\n' $'safe\\''",
        ] {
            let d = guard_payload(&shell_call_tool("intent", "bash", ok), root, false);
            assert!(d.allow, "unexpected ANSI-C deny for {ok}: {:?}", d.reason);
        }
    }

    #[test]
    fn heredoc_non_interpreter_ignored_and_interpreter_inspected() {
        let root = Path::new("D:/workspace");
        let benign = "cat <<'EOF' > README.md\nrm -rf .forma\necho x > GOAL.md\nEOF\nls";
        let d_ok = guard_payload(&shell_call_tool("intent", "bash", benign), root, false);
        assert!(d_ok.allow, "benign heredoc must pass: {:?}", d_ok.reason);

        let indented = "cat <<-EOF\n\trm -rf .forma\n\tEOF";
        assert!(guard_payload(&shell_call_tool("intent", "bash", indented), root, false).allow);

        let node_ro = "node <<'EOF'\nconsole.log('AGENTS.md');\nEOF";
        assert!(guard_payload(&shell_call_tool("run", "bash", node_ro), root, false).allow);

        for bad in [
            "bash <<EOF\nrm -rf .forma\nEOF",
            "sh <<'EOF'\ntee AGENTS.md\nEOF",
            "cat <<'EOF' | bash\nrm -rf .forma\nEOF",
            "node <<'EOF'\nrequire('fs').writeFileSync('AGENTS.md', 'x');\nEOF",
            "python3 <<EOF\nopen('GOAL.md', 'w').write('x')\nEOF",
            "cat <<'EOF' > GOAL.md\nhello\nEOF",
        ] {
            let d = guard_payload(&shell_call_tool("run", "bash", bad), root, false);
            assert!(!d.allow, "expected heredoc deny for: {bad}");
        }
    }

    #[test]
    fn recursive_subshell_substitution_wrapper_inspection() {
        let root = Path::new("D:/workspace");
        for bad in [
            "echo $(tee AGENTS.md)",
            "echo \"$(rm -rf .forma)\"",
            "echo `tee AGENTS.md`",
            "echo \"`rm -rf .devtool`\"",
            "cat <(rm -rf .forma)",
            "tee >(cat > GOAL.md)",
            "{ rm -rf .forma; }",
            "(rm -rf .forma)",
            "env -S \"rm -rf .forma\"",
            "env -S \"sh -c 'tee AGENTS.md'\"",
            "sh -c \"bash -c 'rm -rf .forma'\"",
            "sh -c \"sh -c 'sh -c \\\"sh -c \\\\\\\"tee AGENTS.md\\\\\\\"\\\"'\"",
        ] {
            let d = guard_payload(&shell_call_tool("intent", "bash", bad), root, false);
            assert!(!d.allow, "expected recursive deny for: {bad}");
        }

        // PowerShell backtick inside double quotes escapes quote, NOT command substitution.
        let ps_bt = "echo \"ps `\"hi ; rm -rf .forma`\"\" ok";
        let d_ps = guard_payload(&shell_call_tool("intent", "powershell", ps_bt), root, false);
        assert!(d_ps.allow, "PowerShell backtick escape must pass: {:?}", d_ps.reason);

        // Arrow functions in node -e stay allowed.
        let arrow = "node -e \"const add = (a, b) => a + b; console.log(add(1, 2))\"";
        assert!(guard_payload(&shell_call_tool("run", "bash", arrow), root, false).allow);
    }

    #[test]
    fn tainted_variable_tracking_resolves_assignments() {
        let root = Path::new("D:/workspace");
        for bad in [
            "F=GOAL.md; cp x $F",
            "VAR=AGENTS.md && tee \"$VAR\"",
            "D=.forma; rm -rf \"${D}\"",
            "A=.devtool; B=$A/features; rm -rf \"$B\"",
            "VAR=AGENTS.md tee \"$VAR\"",
        ] {
            let d = guard_payload(&shell_call_tool("intent", "bash", bad), root, false);
            assert!(!d.allow, "expected tainted var deny for: {bad}");
        }
        let ps_var = "$F = 'GOAL.md'; Set-Content $F x";
        assert!(!guard_payload(&shell_call_tool("intent", "powershell", ps_var), root, false).allow);

        for ok in [
            "F=GOAL.md; echo '$F' > out.txt",
            "F=safe.txt; rm \"$F\"",
            "F=AGENTS.md; cat \"$F\"",
        ] {
            let d = guard_payload(&shell_call_tool("intent", "bash", ok), root, false);
            assert!(d.allow, "unexpected tainted var deny for {ok}: {:?}", d.reason);
        }
    }

    #[test]
    fn cd_guard_blocks_top_level_persistent_allows_subshell_and_run_command() {
        let root = Path::new("D:/workspace");
        for tool in ["Bash", "bash", "powershell", "pwsh"] {
            for bad in [
                "cd .forma/protocol",
                "cd .forma/protocol && npm test",
                "pushd .forma/protocol",
                "Set-Location .forma/protocol",
                "{ cd .forma/protocol; npm test; }",
            ] {
                let d = guard_payload(&shell_call_tool("intent", tool, bad), root, false);
                assert!(!d.allow, "expected cd-guard deny for {tool} / {bad}");
            }
            for ok in [
                "(cd .forma/protocol && npm test)",
                "(cd .forma/protocol && npm test) && echo ok",
                "git -C .forma/protocol status",
                "npm --prefix .forma/protocol run lint",
                "echo \"cd .forma/protocol\"",
            ] {
                let d = guard_payload(&shell_call_tool("intent", tool, ok), root, false);
                assert!(d.allow, "unexpected cd-guard deny for {tool} / {ok}: {:?}", d.reason);
            }
            // Subshell cd does not disable delete-guard inside the subshell.
            let sub_bad = "(cd .forma/protocol && rm -rf .forma)";
            assert!(!guard_payload(&shell_call_tool("intent", tool, sub_bad), root, false).allow);
        }

        // Antigravity run_command runs in a fresh PowerShell session per call: top-level cd is allowed.
        let rc_cd = guard_payload(&shell_call("intent", "cd .forma/protocol; npm test"), root, false);
        assert!(rc_cd.allow, "run_command must allow cd: {:?}", rc_cd.reason);
    }

    #[test]
    fn lab_gate_allows_marked_root_blocks_outside_and_fails_closed() {
        let lab_dir = temp_dir("lab_gate_ok");
        let outside_dir = temp_dir("lab_gate_out");
        let marker_path = lab_dir.join(".forma-lab-home");
        fs::write(&marker_path, r#"{"schema":"forma-lab@1"}"#).unwrap();

        let lab_str = lab_dir.to_string_lossy().replace('\\', "/");
        let out_str = outside_dir.to_string_lossy().replace('\\', "/");
        let gate_ok = LabGateConfig::from_strings(Some("1"), Some(&lab_str));

        // Allows file writes inside marked FORMA_LAB_ROOT (both absolute and relative when cwd=lab_dir).
        let in_abs = format!("{lab_str}/src/app.rs");
        let d_in_abs = guard_payload_with_lab(
            &file_call("run", "write_file", &in_abs, "fn main(){}"),
            &outside_dir,
            false,
            &gate_ok,
        );
        assert!(d_in_abs.allow, "expected allow inside lab root: {:?}", d_in_abs.reason);

        let d_in_rel = guard_payload_with_lab(
            &file_call("run", "Edit", "src/app.rs", "fn main(){}"),
            &lab_dir,
            false,
            &gate_ok,
        );
        assert!(d_in_rel.allow, "expected allow for relative path in lab cwd: {:?}", d_in_rel.reason);

        // Blocks file writes/edits/deletes outside FORMA_LAB_ROOT (including traversal and sibling prefix).
        let out_abs = format!("{out_str}/escape.rs");
        for (tool, target) in [
            ("write_file", out_abs.as_str()),
            ("edit_file", "../escape.rs"),
            ("MultiEdit", "src/../../escape.rs"),
            ("replace_file_content", ""),
            ("delete_file", out_abs.as_str()),
        ] {
            let d = guard_payload_with_lab(&file_call("run", tool, target, "x"), &lab_dir, false, &gate_ok);
            assert!(!d.allow, "expected lab-gate deny for {tool} -> {target}");
            assert!(
                d.reason.as_deref().unwrap_or("").contains("outside FORMA_LAB_ROOT"),
                "unexpected reason: {:?}",
                d.reason
            );
        }

        // Read tools stay allowed under lab gate.
        let d_read = guard_payload_with_lab(
            &file_call("intent", "read_file", &out_abs, ""),
            &lab_dir,
            false,
            &gate_ok,
        );
        assert!(d_read.allow);

        // Shell mutations inside lab root allowed; outside lab root denied; read-only allowed.
        let d_sh_in = guard_payload_with_lab(
            &shell_call_tool("run", "bash", "echo ok > out.txt"),
            &lab_dir,
            false,
            &gate_ok,
        );
        assert!(d_sh_in.allow, "unexpected deny for shell write in lab: {:?}", d_sh_in.reason);

        let d_sh_out = guard_payload_with_lab(
            &shell_call_tool("run", "bash", &format!("echo bad > {out_abs}")),
            &lab_dir,
            false,
            &gate_ok,
        );
        assert!(!d_sh_out.allow);

        let d_sh_ro = guard_payload_with_lab(
            &shell_call_tool("run", "bash", "git status"),
            &outside_dir,
            false,
            &gate_ok,
        );
        assert!(d_sh_ro.allow, "read-only shell command should be allowed");

        // Fail-closed when FORMA_LAB_ROOT is missing/empty or lacks .forma-lab-home marker.
        for bad_cfg in [
            LabGateConfig::from_strings(Some("1"), None),
            LabGateConfig::from_strings(Some("true"), Some("")),
            LabGateConfig::from_strings(Some("1"), Some(&out_str)),
        ] {
            let d_file = guard_payload_with_lab(
                &file_call("intent", "Write", &in_abs, "x"),
                &lab_dir,
                false,
                &bad_cfg,
            );
            assert!(!d_file.allow, "expected fail-closed file deny");

            let d_sh = guard_payload_with_lab(
                &shell_call_tool("intent", "bash", "rm -rf temp_dir"),
                &lab_dir,
                false,
                &bad_cfg,
            );
            assert!(!d_sh.allow, "expected fail-closed shell mutation deny");
        }

        let _ = fs::remove_dir_all(&lab_dir);
        let _ = fs::remove_dir_all(&outside_dir);
    }

    #[test]
    fn append_guard_event_writes_sanitized_jsonl() {
        let dir = temp_dir("events");
        append_guard_event(&dir, "Claude", "guard-delete", "block", Some("card-001"))
            .expect("append event 1");
        append_guard_event(
            &dir,
            "sk-secret-value-123",
            "rm -rf /tmp",
            "warn",
            Some("card-001-extra"),
        )
        .expect("append event 2");

        let path = dir.join(".forma").join("living").join("guard-events.jsonl");
        let raw = fs::read_to_string(&path).expect("read guard-events.jsonl");
        assert!(!raw.contains("sk-secret-value-123"));
        assert!(!raw.contains("/tmp"));

        let lines: Vec<&str> = raw.lines().collect();
        assert_eq!(lines.len(), 2);

        let e1 = json::parse(lines[0]).expect("parse line 1");
        assert_eq!(e1.get("engine").and_then(|v| v.as_str()), Some("claude"));
        assert_eq!(
            e1.get("guard_id").and_then(|v| v.as_str()),
            Some("guard-delete")
        );
        assert_eq!(e1.get("action").and_then(|v| v.as_str()), Some("block"));
        assert_eq!(e1.get("card").and_then(|v| v.as_str()), Some("card-001"));
        assert!(e1
            .get("ts")
            .and_then(|v| v.as_str())
            .is_some_and(|t| t.ends_with('Z') && t.len() == 20));

        let e2 = json::parse(lines[1]).expect("parse line 2");
        assert_eq!(e2.get("engine").and_then(|v| v.as_str()), Some("unknown"));
        assert_eq!(e2.get("guard_id").and_then(|v| v.as_str()), Some("guard"));
        assert_eq!(e2.get("action").and_then(|v| v.as_str()), Some("warn"));
        assert_eq!(e2.get("card"), Some(&Json::Null));

        assert_eq!(unix_secs_to_iso8601(0), "1970-01-01T00:00:00Z");
        assert_eq!(classify_guard_id("lab-gate: outside"), "lab-gate");
        assert_eq!(classify_guard_id("Writing AGENTS.md (write law)"), "write-law");

        // Fail-safe: invalid root returns Err without panicking.
        let blocker = dir.join("blocker");
        fs::write(&blocker, "x").expect("write blocker");
        assert!(append_guard_event(&blocker, "claude", "guard", "block", None).is_err());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn check_hygiene_blocks_backups_in_asset_zones() {
        let card = format!("card-{:03}", 42);
        assert!(check_hygiene_write("assets/scene.bak").is_some());
        assert!(check_hygiene_write("assets/model_backup_v2.png").is_some());
        assert!(check_hygiene_write("project/resources/palette_old.json").is_some());
        assert!(check_hygiene_write(&format!("project/cards/{card}/assets/dump.tmp")).is_some());
        assert!(check_hygiene_write(r"assets\nested\copy.orig").is_some());
        assert!(check_hygiene_write("assets/data.backup").is_some());
        assert!(check_hygiene_write("assets/bundle.zip").is_some());
        assert!(check_hygiene_write("assets/archive.tar").is_some());
        assert!(check_hygiene_write("assets/archive.tar.gz").is_some());
        assert!(check_hygiene_write("assets/archive.7z").is_some());
        assert!(check_hygiene_write("assets/archive.rar").is_some());
        assert!(check_hygiene_write("assets/banner_old_v2.png").is_some());
        assert!(check_hygiene_write(&format!("project/cards/{card}/assets/release.zip")).is_some());
        assert!(check_hygiene_write(&format!("project/cards/{card}/assets/release.tar.gz")).is_some());
    }

    #[test]
    fn check_hygiene_allows_clean_assets_and_scratch_zones() {
        let card = format!("card-{:03}", 42);
        assert!(check_hygiene_write("assets/hero.webp").is_none());
        assert!(check_hygiene_write("project/resources/manifest.json").is_none());
        assert!(check_hygiene_write(&format!("project/cards/{card}/work/scene.bak")).is_none());
        assert!(check_hygiene_write("R:/forma-tmp/assets/scene.bak").is_none());
        assert!(check_hygiene_write(".forma-lab-home/assets/test.tmp").is_none());
    }

    #[test]
    fn check_hygiene_classifies_guard_event_id() {
        let reason = check_hygiene_write("assets/scene.bak").expect("expected denial");
        assert_eq!(classify_guard_id(&reason), "hygiene-write");
        assert!(reason.contains("project/cards/<card>/work/"));
        assert!(reason.contains("R:/forma-tmp/"));
    }

    #[test]
    fn check_hygiene_ignores_non_asset_paths() {
        assert!(check_hygiene_write("src/legacy_backup.ts").is_none());
        assert!(check_hygiene_write("project/docs/notes.bak").is_none());
        assert!(check_hygiene_write("").is_none());
    }

    #[test]
    fn hygiene_exception_matches_exact_and_globs() {
        assert!(hygiene_exception_matches(
            "project/cards/card-042/assets/bundle.zip",
            "project/cards/card-042/assets/bundle.zip"
        ));
        assert!(hygiene_exception_matches(
            r".\assets\Release\Pkg.ZIP",
            "assets/release/pkg.zip"
        ));
        assert!(hygiene_exception_matches("assets/*.zip", "assets/pkg.zip"));
        assert!(!hygiene_exception_matches("assets/*.zip", "assets/sub/pkg.zip"));
        assert!(hygiene_exception_matches("assets/**/*.zip", "assets/sub/deep/pkg.zip"));
        assert!(hygiene_exception_matches(
            "project/cards/card-*/assets/*.tar.gz",
            "project/cards/card-042/assets/archive.tar.gz"
        ));
        assert!(!hygiene_exception_matches("", "assets/pkg.zip"));
        assert!(!hygiene_exception_matches("assets/*.zip", ""));
    }

    #[test]
    fn check_hygiene_write_with_root_respects_exceptions_and_fails_closed() {
        let dir = env::temp_dir().join(format!(
            "forma-core-hygiene-exc-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        let cfg_dir = dir.join("project").join("config");
        fs::create_dir_all(&cfg_dir).expect("mkdir config");

        // Missing HYGIENE.json keeps the block active.
        assert!(check_hygiene_write_with_root("assets/bundle.zip", Some(&dir)).is_some());

        // Valid HYGIENE.json allows listed exception and blocks unlisted paths.
        fs::write(
            cfg_dir.join("HYGIENE.json"),
            r#"{"exceptions":["assets/allowed.zip","project/cards/card-*/assets/*.tar.gz"]}"#,
        )
        .expect("write hygiene json");
        assert!(check_hygiene_write_with_root("assets/allowed.zip", Some(&dir)).is_none());
        assert!(check_hygiene_write_with_root(
            "project/cards/card-042/assets/release.tar.gz",
            Some(&dir)
        )
        .is_none());
        assert!(check_hygiene_write_with_root("assets/unlisted.zip", Some(&dir)).is_some());
        assert!(check_hygiene_write_with_root("assets/allowed.zip", None).is_some());

        // Malformed HYGIENE.json fails closed (preserves block).
        fs::write(cfg_dir.join("HYGIENE.json"), "{not-json").expect("write bad json");
        assert!(check_hygiene_write_with_root("assets/allowed.zip", Some(&dir)).is_some());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn kit_epic3_role_only_boundaries() {
        let root = Path::new("D:/workspace");
        for ok in [
            ".forma/protocol/skills/forma/core/agents-canon/run/run-sample.md",
            "project/extensions/custom/claude/agents/run/run-sample.md",
            "project/extensions/custom/agents/run/run-sample.md",
            "project/config/models.json",
            "project/cards/card-001/notes.md",
            ".forma/living/broker-index.json",
            ".forma/board/tmp/scratch.txt",
        ] {
            let d = guard_payload(&file_call("kit", "write_file", ok, "# role"), root, false);
            assert!(d.allow, "expected Kit allow for {ok}: {:?}", d.reason);
        }
        assert!(is_kit_role_path(
            ".forma/protocol/skills/forma/core/agents-canon/run/run-sample.md",
            root
        ));
        assert!(is_kit_role_path(
            "project/extensions/custom/claude/agents/run/run-sample.md",
            root
        ));
        assert!(!is_kit_role_path(
            ".forma/protocol/skills/forma/core/agents-canon/core.md",
            root
        ));

        for bad in [
            ".forma/protocol/skills/forma/core/board/card-move.cjs",
            ".forma/protocol/skills/forma/core/rules/guard-route-transition.cjs",
            ".forma/protocol/native/forma-core/src/guard.rs",
            ".forma/protocol/skills/forma/core/agents-canon/core.md",
            ".forma/board/boards.json",
            ".forma/scripts/dispatch-node.cjs",
            ".forma/bin/forma-core.wasm",
            "project/src/app.rs",
        ] {
            let d = guard_payload(&file_call("kit", "write_file", bad, "x"), root, false);
            assert!(!d.allow, "expected Kit deny for {bad}");
            assert_eq!(
                classify_guard_id(d.reason.as_deref().unwrap_or("")),
                "kit-scope"
            );
        }

        let sh_bad = guard_payload(
            &shell_call("kit", "echo x > .forma/board/boards.json"),
            root,
            false,
        );
        assert!(!sh_bad.allow, "expected Kit shell deny on .forma/board/boards.json");
    }

    #[test]
    fn helper_allowlist_and_boundaries() {
        let root = Path::new("D:/workspace");
        assert_eq!(HELPER_ROLES.len(), 5);
        for (input, expected) in [
            ("broker", Some("broker")),
            ("archivist", Some("archivist")),
            ("asset-describer", Some("asset-describer")),
            ("describer", Some("asset-describer")),
            ("plumb", Some("plumb")),
            ("executor", Some("executor")),
            ("unknown-helper", None),
            ("run", None),
            ("intent", None),
        ] {
            assert_eq!(canonical_helper_name(input), expected);
            assert_eq!(is_allowed_helper(input), expected.is_some());
        }

        // None of the 5 helpers may confirm/close cards via card-move.
        for helper in HELPER_ROLES {
            for target in ["done", "close", "accept", "core-close"] {
                let cmd = format!("node .forma/board/card-move.cjs --id card-001 --to {target}");
                let d = guard_payload(&shell_call(helper, &cmd), root, false);
                assert!(!d.allow, "expected {helper} deny for --to {target}");
            }
        }

        // Plumb is read-only outside scratch/living.
        assert!(guard_payload(
            &file_call("plumb", "write_file", "project/cards/card-001/work/plumb.json", "{}"),
            root,
            false
        )
        .allow);
        assert!(guard_payload(
            &file_call("plumb", "write_file", ".forma/living/plumb-cache.json", "{}"),
            root,
            false
        )
        .allow);
        assert!(!guard_payload(
            &file_call("plumb", "write_file", "project/src/app.rs", "x"),
            root,
            false
        )
        .allow);
        assert!(!guard_payload(
            &file_call("plumb", "write_file", ".devtool/features/card-001.md", "x"),
            root,
            false
        )
        .allow);

        // asset-describer may write project/resources/, not project/src/.
        assert!(guard_payload(
            &file_call("asset-describer", "write_file", "project/resources/index.json", "{}"),
            root,
            false
        )
        .allow);
        assert!(!guard_payload(
            &file_call("asset-describer", "write_file", "project/src/app.rs", "x"),
            root,
            false
        )
        .allow);

        // broker and archivist may write bookkeeping, not product code or direct cards.
        assert!(guard_payload(
            &file_call("broker", "write_file", "project/config/models.json", "{}"),
            root,
            false
        )
        .allow);
        assert!(guard_payload(
            &file_call("archivist", "write_file", "project/docs/overview.md", "# doc"),
            root,
            false
        )
        .allow);
        for helper in ["broker", "archivist"] {
            assert!(!guard_payload(
                &file_call(helper, "write_file", "project/src/app.rs", "x"),
                root,
                false
            )
            .allow);
            assert!(!guard_payload(
                &file_call(helper, "write_file", ".devtool/features/card-001.md", "x"),
                root,
                false
            )
            .allow);
        }
    }

    #[test]
    fn core_epic5_slots_and_boundaries() {
        let root = Path::new("D:/workspace");
        for ok in EPIC5_CORE_SLOTS {
            assert!(
                validate_epic5_slot(ok).is_ok(),
                "expected valid Epic 5 slot: {ok}"
            );
        }
        for bad in [
            "",
            "spec",
            "intent:intent",
            "spec:intent",
            "kit:intent",
            "run:intent",
            "spec:spec/intent",
            "run:run",
        ] {
            assert!(
                validate_epic5_slot(bad).is_err(),
                "expected Epic 5 slot rejection for: {bad}"
            );
        }

        let d_file = guard_payload(
            &file_call("core", "write_file", "project/src/app.rs", "fn main(){}"),
            root,
            false,
        );
        assert!(!d_file.allow);
        assert_eq!(
            classify_guard_id(d_file.reason.as_deref().unwrap_or("")),
            "core-scope"
        );

        let d_sh = guard_payload(
            &shell_call("core", "echo x > project/src/app.rs"),
            root,
            false,
        );
        assert!(!d_sh.allow);

        let d_ok = guard_payload(
            &file_call("core", "write_file", ".forma/living/core-precheck.json", "{}"),
            root,
            false,
        );
        assert!(d_ok.allow, "unexpected Core deny: {:?}", d_ok.reason);
    }
}
