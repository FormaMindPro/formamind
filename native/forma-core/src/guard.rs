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

const SHELL_TOOLS: &[&str] = &["run_command", "bash", "powershell", "pwsh", "cmd"];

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

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ShellSegment {
    pub raw: String,
    pub stripped: String,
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
    println!("{}", decision.to_json_string());
    0
}

// ---- Quote-aware Bash + PowerShell shell lexer --------------------------------------------------

fn is_unquoted_escapable(ch: char) -> bool {
    matches!(ch, '"' | '\'' | '>' | '`' | ';' | '|' | '&')
}

fn is_dq_escape(ch: char, next: Option<char>, in_backtick: bool) -> bool {
    if ch == '\\' {
        return matches!(next, Some('"' | '\\' | '`'));
    }
    if ch == '`' && !in_backtick {
        return matches!(next, Some('"' | '`'));
    }
    false
}

/// Strip characters inside single ('...') and double ("...") quotes while preserving
/// outer quote delimiters ("" or ''). Supports PowerShell doubled '' inside single quotes,
/// backslash escapes (\") and PowerShell backtick escapes (`") inside double quotes,
/// JS template backticks inside double quotes without inverting trailing quotes,
/// and leaves backslashes inside single quotes literal so Windows paths like 'D:\dir\' close.
pub fn strip_quoted(cmd: &str) -> String {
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
                if (ch == '\\' || ch == '`') && next.is_some_and(is_unquoted_escapable) {
                    out.push(' ');
                    out.push(' ');
                    i += 2;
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
                    if next == Some('\'') {
                        i += 2;
                        continue;
                    }
                    quote = None;
                    out.push(ch);
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick) {
                    i += 2;
                    continue;
                }
                if ch == '`' {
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

/// Split a shell command into segments on unquoted &&, ||, ;, |, and newlines.
/// Preserves noclobber redirection (>|) without splitting.
pub fn split_segments(cmd: &str) -> Vec<ShellSegment> {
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
    let mut i = 0usize;

    let push_seg = |start_c: usize, end_c: usize, out: &mut Vec<ShellSegment>| {
        let raw = &cmd[byte_offsets[start_c]..byte_offsets[end_c]];
        if !raw.trim().is_empty() {
            out.push(ShellSegment {
                raw: raw.to_string(),
                stripped: strip_quoted(raw),
            });
        }
    };

    while i < chars.len() {
        let ch = chars[i];
        let next = chars.get(i + 1).copied();
        match quote {
            None => {
                if (ch == '\\' || ch == '`') && next.is_some_and(is_unquoted_escapable) {
                    i += 2;
                    continue;
                }
                if ch == '"' || ch == '\'' {
                    quote = Some(ch);
                    in_backtick = false;
                } else if ch == ';' || ch == '\n' {
                    push_seg(raw_start_char, i, &mut segments);
                    raw_start_char = i + 1;
                } else if ch == '\r' {
                    push_seg(raw_start_char, i, &mut segments);
                    if next == Some('\n') {
                        i += 1;
                    }
                    raw_start_char = i + 1;
                } else if ch == '&' && next == Some('&') {
                    push_seg(raw_start_char, i, &mut segments);
                    i += 1;
                    raw_start_char = i + 1;
                } else if ch == '|' {
                    if i > 0 && chars[i - 1] == '>' && next != Some('|') {
                        i += 1;
                        continue;
                    }
                    push_seg(raw_start_char, i, &mut segments);
                    if next == Some('|') {
                        i += 1;
                    }
                    raw_start_char = i + 1;
                }
            }
            Some('\'') => {
                if ch == '\'' {
                    if next == Some('\'') {
                        i += 1;
                    } else {
                        quote = None;
                    }
                }
            }
            Some(_) => {
                if is_dq_escape(ch, next, in_backtick) {
                    i += 1;
                } else if ch == '`' {
                    in_backtick = !in_backtick;
                } else if ch == '"' {
                    quote = None;
                    in_backtick = false;
                }
            }
        }
        i += 1;
    }
    push_seg(raw_start_char, chars.len(), &mut segments);
    segments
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

fn tokenize_words(seg: &str) -> Vec<String> {
    let chars: Vec<char> = seg.chars().collect();
    let mut words = Vec::new();
    let mut cur = String::new();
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
                        in_word = false;
                    }
                } else if (ch == '\\' || ch == '`') && next.is_some_and(is_unquoted_escapable) {
                    in_word = true;
                    cur.push(next.unwrap());
                    i += 1;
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
                    if next == Some('\'') {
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
                if is_dq_escape(ch, next, in_backtick) {
                    cur.push(next.unwrap());
                    i += 1;
                } else if ch == '`' {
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
    }
    words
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
                "sudo" | "env" | "command" | "exec" | "nohup" | "npx" | "call" | "&"
            )
        {
            idx += 1;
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

fn is_write_verb_at_cmd_pos(words: &[String]) -> bool {
    let Some(idx) = command_index(words) else {
        return false;
    };
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];
    if WRITE_VERBS.contains(&cmd.as_str()) {
        return true;
    }
    match cmd.as_str() {
        "sed" => has_inplace_flag(args, &["-e", "-f", "--expression", "--file"]),
        "perl" => has_inplace_flag(args, &["-e", "-E"]),
        "node" => extract_node_eval_scripts(args)
            .iter()
            .any(|s| script_has_write_markers(s)),
        c if is_python_cmd(c) => extract_python_eval_scripts(args)
            .iter()
            .any(|s| script_has_write_markers(s)),
        _ => false,
    }
}

fn is_write_segment_parsed(seg: &ShellSegment) -> bool {
    if has_stripped_redirection(&seg.stripped) {
        return true;
    }
    let words = tokenize_words(&seg.raw);
    is_write_verb_at_cmd_pos(&words)
}

/// Detect whether a shell segment performs a file write via unquoted redirection
/// or a write verb at command position.
pub fn is_write_segment(seg: &str) -> bool {
    let parsed = ShellSegment {
        raw: seg.to_string(),
        stripped: strip_quoted(seg),
    };
    is_write_segment_parsed(&parsed)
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

fn unwrap_nested_shell(seg_raw: &str, words: &[String]) -> Option<String> {
    let idx = command_index(words)?;
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];
    match cmd.as_str() {
        "bash" | "sh" | "zsh" => {
            for i in 0..args.len() {
                if args[i] == "-c" || is_short_flag_containing(&args[i], 'c') {
                    return args.get(i + 1).cloned();
                }
            }
            None
        }
        "powershell" | "pwsh" => {
            for i in 0..args.len() {
                let lower = args[i].to_ascii_lowercase();
                if lower == "-command" || lower == "-c" {
                    let rest = &args[i + 1..];
                    if rest.len() == 1 {
                        return Some(rest[0].clone());
                    }
                    if !rest.is_empty() {
                        return raw_after_flag(seg_raw, &lower);
                    }
                }
            }
            None
        }
        "cmd" => {
            for i in 0..args.len() {
                let lower = args[i].to_ascii_lowercase();
                if lower == "/c" || lower == "/k" {
                    let rest = &args[i + 1..];
                    if rest.len() == 1 {
                        return Some(rest[0].clone());
                    }
                    if !rest.is_empty() {
                        return raw_after_flag(seg_raw, &lower);
                    }
                }
            }
            None
        }
        _ => None,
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

fn is_verifier_allowed_write_path(target: &str, root: &Path) -> bool {
    let raw = strip_outer_quotes(target).replace('\\', "/");
    if raw.is_empty() {
        return false;
    }
    let norm_raw = posix_normalize(&raw);
    if is_ram_disk_tmp(&norm_raw) {
        return true;
    }
    let rel = rel_of(target, root);
    if is_ram_disk_tmp(&rel) {
        return true;
    }
    is_card_work_path(&rel)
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

pub fn agent_cli_violation(cmd: &str) -> Option<String> {
    if cmd.trim().is_empty() {
        return None;
    }
    for seg in split_segments(cmd) {
        let words = tokenize_words(&seg.raw);
        let Some(idx) = command_index(&words) else {
            continue;
        };
        if is_dispatch_node_segment(&words, idx) {
            continue;
        }
        let bin = normalize_command_name(&words[idx]);
        if !matches!(bin.as_str(), "opencode" | "claude" | "qwen" | "codex") {
            continue;
        }
        let rest_words = &words[idx + 1..];
        let rest = rest_words.join(" ");
        let head = rest_words.first().map(|s| s.as_str()).unwrap_or("");
        if is_agent_readonly_head(head) {
            continue;
        }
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
    None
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
        && (matches_role_prefix(&lower, "verifier")
            || matches_role_prefix(&lower, "test-executor"))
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

fn is_git_clean_dangerous(words: &[String], cmd_idx: usize) -> bool {
    let args = &words[cmd_idx + 1..];
    if args.first().map(|s| s.to_ascii_lowercase()).as_deref() != Some("clean") {
        return false;
    }
    let flags = &args[1..];
    let mut dry_run = false;
    let mut force_or_dir = false;
    for f in flags {
        let lower = f.to_ascii_lowercase();
        if lower == "--dry-run" {
            dry_run = true;
        } else if lower == "--force" || lower == "--directories" {
            force_or_dir = true;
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
            }
        }
    }
    force_or_dir && !dry_run
}

fn is_cmd_switch(tok: &str) -> bool {
    let b = tok.as_bytes();
    b.len() == 2 && b[0] == b'/' && b[1].is_ascii_alphabetic()
}

fn check_delete_segment(words: &[String], root: &Path) -> Option<String> {
    let idx = command_index(words)?;
    let cmd = normalize_command_name(&words[idx]);
    let args = &words[idx + 1..];

    if cmd == "git" && is_git_clean_dangerous(words, idx) {
        return Some("git clean".to_string());
    }
    if cmd == "find" && args.iter().any(|a| a.eq_ignore_ascii_case("-delete")) {
        for tok in args {
            if tok.starts_with('-') {
                continue;
            }
            if is_protected_path(tok, root) {
                return Some(rel_of(tok, root));
            }
        }
        return None;
    }
    if !DELETE_VERBS.contains(&cmd.as_str()) {
        return None;
    }
    let recursive = has_recursive_flag(args);
    for tok in args {
        if tok.starts_with('-') || is_cmd_switch(tok) {
            continue;
        }
        if is_protected_path(tok, root) {
            return Some(rel_of(tok, root));
        }
        if recursive && is_dangerous_mask(tok) {
            return Some(tok.clone());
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

struct ShellCtx<'a> {
    root: &'a Path,
    run_agent: bool,
    kit_agent: bool,
    verifier_agent: bool,
    sanctioned_by_field: bool,
    marker_active: bool,
}

fn check_shell_command(
    command: &str,
    ctx: &ShellCtx<'_>,
    used_unlock: &mut bool,
    depth: usize,
) -> Decision {
    if command.trim().is_empty() || depth > 3 {
        return Decision::allow();
    }

    if let Some(bin) = agent_cli_violation(command) {
        return Decision::deny(format!(
            "Direct {bin} invocation bypasses card-move.cjs and dispatch-node.cjs: dispatch through dispatch-node.cjs instead. Read-only probes (--version, --help, models, auth) stay allowed."
        ));
    }

    for seg in split_segments(command) {
        let words = tokenize_words(&seg.raw);

        if depth < 3 {
            if let Some(nested) = unwrap_nested_shell(&seg.raw, &words) {
                let sub = check_shell_command(&nested, ctx, used_unlock, depth + 1);
                if !sub.allow {
                    return sub;
                }
            }
        }

        if let Some(target) = check_delete_segment(&words, ctx.root) {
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

        if (ctx.run_agent || ctx.verifier_agent)
            && mentions_card_script(&seg.stripped, "card-move")
            && contains_move_close_target(&seg.raw)
        {
            return Decision::deny(
                "Run/Verifier confirms nothing: moving a card into done/close/accept/core-close is the receiving node's decision, never the doer's.",
            );
        }

        if !is_write_segment_parsed(&seg) {
            continue;
        }

        if let Some(law_hit) = find_write_law_in_segment(&seg.raw, ctx.root) {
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
            && !mentions_card_script(&seg.stripped, "new-card")
            && !mentions_card_script(&seg.stripped, "card-move")
        {
            if let Some(m) = extract_path_refs(&seg.raw, ".devtool/features")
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
            for m in extract_path_refs(&seg.raw, "project/cards") {
                let rel = rel_of(&m, ctx.root);
                if is_material_outside_card(&rel) {
                    return Decision::deny(format!(
                        "Run writes card material only under project/cards/card-NNN/: command names {rel}."
                    ));
                }
            }
        }

        if ctx.kit_agent {
            for m in extract_path_refs(&seg.raw, "project/") {
                if is_product_path(&m, ctx.root) {
                    return Decision::deny(format!(
                        "Kit does not edit product code: {} is outside the kit scope.",
                        rel_of(&m, ctx.root)
                    ));
                }
            }
        }
    }

    Decision::allow()
}

pub fn guard_payload(payload: &Json, root: &Path, allow_consume_unlock: bool) -> Decision {
    let (tool_name, args) = normalize_call(payload);
    let tool = tool_name.to_ascii_lowercase();
    let agent = agent_type_of(payload, args);
    let run_agent = is_run_agent(&agent);
    let kit_agent = is_kit_agent(&agent);
    let verifier_agent = is_verifier_agent(&agent);
    let sanctioned_by_field = is_sanctioned_by_field(payload, args);
    let marker_active = allow_consume_unlock && unlock_active(root);
    let mut used_unlock = false;

    if SHELL_TOOLS.contains(&tool.as_str()) {
        let command = arg_by_keys(args, COMMAND_KEYS);
        if command.is_empty() {
            return Decision::allow();
        }
        let ctx = ShellCtx {
            root,
            run_agent,
            kit_agent,
            verifier_agent,
            sanctioned_by_field,
            marker_active,
        };
        let decision = check_shell_command(&command, &ctx, &mut used_unlock, 0);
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
            "Verifier ({agent}) writes only inside project/cards/card-NNN/work/ or R:/forma-tmp/: {shown} is denied."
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
            "project/cards/card-001/notes.md",
            "R:/forma-tmp/../../escape.txt",
            "project/cards/card-001/work/../../../escape.txt",
            "project/cards/card-001/work",
        ] {
            let d = guard_payload(&file_call("verifier", "write_file", bad, "x"), root, false);
            assert!(!d.allow, "expected verifier deny for {bad}");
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
        ] {
            let d = guard_payload(&file_call("verifier", "write_file", ok, "x"), root, false);
            assert!(d.allow, "unexpected verifier deny for {ok}: {:?}", d.reason);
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
        for agent in ["run", "run-rust", "verifier", "test-executor"] {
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
}
