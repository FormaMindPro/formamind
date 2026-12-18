// Incremental transcript indexer and streaming graph search for forma-core.
// Pure Rust std + crate::json, strictly ASCII, zero external crates.

use std::collections::{BTreeMap, HashSet};
use std::fs::{self, File, OpenOptions};
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::time::Instant;

use crate::json::Json;

pub fn run(args: &[String]) -> i32 {
    if args.is_empty() {
        print_usage();
        return 2;
    }
    match args[0].as_str() {
        "--help" | "-h" | "help" => {
            print_usage();
            0
        }
        "transcript" => run_transcript(&args[1..]),
        "graph" => run_graph(&args[1..]),
        other => {
            eprintln!("forma-core index: unknown subcommand '{other}'");
            print_usage();
            2
        }
    }
}

fn print_usage() {
    eprintln!(
        "Usage:\n\
         \x20 forma-core index transcript <transcript.jsonl> [--state <offset-state.json>] [--out-ledger <calls.jsonl>]\n\
         \x20 forma-core index graph <query> [--root <dir>] [--graph <board|central|arsenal|resources>] [--limit <N>]"
    );
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TranscriptSummary {
    pub file: String,
    pub prev_offset: u64,
    pub new_offset: u64,
    pub new_lines: u64,
    pub steps_with_usage: u64,
    pub input_tokens: u64,
    pub output_tokens: u64,
    pub cache_read_tokens: u64,
    pub cache_write_tokens: u64,
    pub subagents_found: u64,
    pub elapsed_ms: u64,
}

impl TranscriptSummary {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert("file".to_string(), Json::Str(self.file.clone()));
        m.insert("prev_offset".to_string(), Json::Num(self.prev_offset as f64));
        m.insert("new_offset".to_string(), Json::Num(self.new_offset as f64));
        m.insert("new_lines".to_string(), Json::Num(self.new_lines as f64));
        m.insert(
            "steps_with_usage".to_string(),
            Json::Num(self.steps_with_usage as f64),
        );
        m.insert(
            "input_tokens".to_string(),
            Json::Num(self.input_tokens as f64),
        );
        m.insert(
            "output_tokens".to_string(),
            Json::Num(self.output_tokens as f64),
        );
        m.insert(
            "cache_read_tokens".to_string(),
            Json::Num(self.cache_read_tokens as f64),
        );
        m.insert(
            "cache_write_tokens".to_string(),
            Json::Num(self.cache_write_tokens as f64),
        );
        m.insert(
            "subagents_found".to_string(),
            Json::Num(self.subagents_found as f64),
        );
        m.insert("elapsed_ms".to_string(), Json::Num(self.elapsed_ms as f64));
        Json::Obj(m)
    }
}

#[derive(Debug, Clone)]
struct SubagentRecord {
    tool: String,
    conversation_id: Option<String>,
    agent_type: Option<String>,
}

fn run_transcript(args: &[String]) -> i32 {
    let mut transcript_path: Option<String> = None;
    let mut state_path: Option<String> = None;
    let mut out_ledger_path: Option<String> = None;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--state" => {
                i += 1;
                if i >= args.len() {
                    eprintln!("forma-core index transcript: --state requires a path");
                    return 2;
                }
                state_path = Some(args[i].clone());
            }
            "--out-ledger" => {
                i += 1;
                if i >= args.len() {
                    eprintln!("forma-core index transcript: --out-ledger requires a path");
                    return 2;
                }
                out_ledger_path = Some(args[i].clone());
            }
            "--help" | "-h" => {
                print_usage();
                return 0;
            }
            arg if arg.starts_with('-') => {
                eprintln!("forma-core index transcript: unknown flag '{arg}'");
                return 2;
            }
            arg => {
                if transcript_path.is_none() {
                    transcript_path = Some(arg.to_string());
                } else {
                    eprintln!("forma-core index transcript: unexpected positional argument '{arg}'");
                    return 2;
                }
            }
        }
        i += 1;
    }

    let path = match transcript_path {
        Some(p) => p,
        None => {
            eprintln!("forma-core index transcript: missing <transcript.jsonl>");
            return 2;
        }
    };

    match index_transcript(
        Path::new(&path),
        state_path.as_deref().map(Path::new),
        out_ledger_path.as_deref().map(Path::new),
    ) {
        Ok(summary) => {
            println!("{}", summary.to_json().to_json_string());
            0
        }
        Err(err) => {
            eprintln!("forma-core index transcript: {err}");
            1
        }
    }
}

fn read_saved_offset(state_path: &Path) -> u64 {
    let content = match fs::read_to_string(state_path) {
        Ok(c) => c,
        Err(_) => return 0,
    };
    let parsed = match crate::json::parse(&content) {
        Ok(v) => v,
        Err(_) => return 0,
    };
    parsed
        .get("byte_offset")
        .and_then(|v| v.as_f64())
        .filter(|n| n.is_finite() && *n >= 0.0)
        .map(|n| n as u64)
        .unwrap_or(0)
}

fn write_saved_offset(state_path: &Path, file_str: &str, offset: u64) -> Result<(), String> {
    if let Some(parent) = state_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("failed to create state dir: {e}"))?;
        }
    }
    let mut obj = BTreeMap::new();
    obj.insert("file".to_string(), Json::Str(file_str.to_string()));
    obj.insert("byte_offset".to_string(), Json::Num(offset as f64));
    let payload = Json::Obj(obj).to_json_string();
    fs::write(state_path, payload).map_err(|e| format!("failed to write state file: {e}"))
}

fn as_u64(val: &Json) -> Option<u64> {
    val.as_f64()
        .filter(|n| n.is_finite() && *n >= 0.0)
        .map(|n| n as u64)
}

fn first_u64(obj: &Json, keys: &[&str]) -> Option<u64> {
    for k in keys {
        if let Some(v) = obj.get(k).and_then(as_u64) {
            return Some(v);
        }
    }
    None
}

fn extract_usage_fields(obj: &Json) -> Option<(u64, u64, u64, u64)> {
    let input = first_u64(
        obj,
        &[
            "input_tokens",
            "inputTokens",
            "prompt_tokens",
            "promptTokens",
            "promptTokenCount",
        ],
    );
    let output = first_u64(
        obj,
        &[
            "output_tokens",
            "outputTokens",
            "completion_tokens",
            "completionTokens",
            "candidatesTokenCount",
        ],
    );
    let cache_read = first_u64(
        obj,
        &[
            "cache_read_tokens",
            "cacheReadTokens",
            "cache_read_input_tokens",
            "cacheReadInputTokens",
            "cachedContentTokenCount",
        ],
    );
    let cache_write = first_u64(
        obj,
        &[
            "cache_write_tokens",
            "cacheWriteTokens",
            "cache_creation_input_tokens",
            "cacheCreationInputTokens",
        ],
    );

    if input.is_some() || output.is_some() || cache_read.is_some() || cache_write.is_some() {
        Some((
            input.unwrap_or(0),
            output.unwrap_or(0),
            cache_read.unwrap_or(0),
            cache_write.unwrap_or(0),
        ))
    } else {
        None
    }
}

fn is_planner_response(val: &Json) -> bool {
    for key in &["type", "stepType", "step_type", "kind"] {
        if let Some(s) = val.get(key).and_then(Json::as_str) {
            if s.contains("PLANNER_RESPONSE") || s.eq_ignore_ascii_case("planner_response") {
                return true;
            }
        }
    }
    false
}

fn extract_usage_from_line(val: &Json) -> Option<(u64, u64, u64, u64)> {
    let candidates: [Option<&Json>; 10] = [
        val.get("usage"),
        val.get("usageMetadata"),
        val.get("usage_metadata"),
        val.get("message").and_then(|m| m.get("usage")),
        val.get("plannerResponse")
            .and_then(|p| p.get("usage").or_else(|| p.get("usageMetadata"))),
        val.get("planner_response")
            .and_then(|p| p.get("usage").or_else(|| p.get("usage_metadata"))),
        val.get("response")
            .and_then(|r| r.get("usage").or_else(|| r.get("usageMetadata"))),
        val.get("metadata")
            .and_then(|m| m.get("usage").or_else(|| m.get("usageMetadata"))),
        val.get("plannerResponse"),
        if is_planner_response(val) {
            Some(val)
        } else {
            None
        },
    ];

    for cand in candidates.into_iter().flatten() {
        if let Some(u) = extract_usage_fields(cand) {
            return Some(u);
        }
    }
    extract_usage_fields(val)
}

fn find_conv_id_shallow(obj: &Json) -> Option<String> {
    for k in &["conversationId", "conversation_id", "subagentConversationId"] {
        if let Some(s) = obj.get(k).and_then(Json::as_str) {
            if !s.is_empty() {
                return Some(s.to_string());
            }
        }
    }
    None
}

fn find_agent_type_shallow(obj: &Json) -> Option<String> {
    for k in &["subagent_type", "agent_type", "agentType", "role", "profile"] {
        if let Some(s) = obj.get(k).and_then(Json::as_str) {
            if !s.is_empty() {
                return Some(s.to_string());
            }
        }
    }
    for container in &["arguments", "input", "args", "params"] {
        if let Some(sub) = obj.get(container) {
            for k in &["subagent_type", "agent_type", "agentType", "role", "profile"] {
                if let Some(s) = sub.get(k).and_then(Json::as_str) {
                    if !s.is_empty() {
                        return Some(s.to_string());
                    }
                }
            }
        }
    }
    None
}

fn collect_subagents(
    val: &Json,
    records: &mut Vec<SubagentRecord>,
    seen_conv_ids: &mut HashSet<String>,
) {
    match val {
        Json::Obj(map) => {
            let mut is_invoke = false;
            for k in &["name", "tool", "tool_name", "toolName", "function", "type"] {
                if let Some(s) = map.get(*k).and_then(Json::as_str) {
                    if s == "invoke_subagent" {
                        is_invoke = true;
                        break;
                    }
                }
            }

            let conv_id = find_conv_id_shallow(val);
            if is_invoke {
                let agent_type = find_agent_type_shallow(val);
                if let Some(ref cid) = conv_id {
                    seen_conv_ids.insert(cid.clone());
                }
                records.push(SubagentRecord {
                    tool: "invoke_subagent".to_string(),
                    conversation_id: conv_id,
                    agent_type,
                });
            } else if let Some(cid) = conv_id {
                if seen_conv_ids.insert(cid.clone()) {
                    records.push(SubagentRecord {
                        tool: "conversation_ref".to_string(),
                        conversation_id: Some(cid),
                        agent_type: find_agent_type_shallow(val),
                    });
                }
            }

            for v in map.values() {
                collect_subagents(v, records, seen_conv_ids);
            }
        }
        Json::Arr(items) => {
            for item in items {
                collect_subagents(item, records, seen_conv_ids);
            }
        }
        _ => {}
    }
}

fn append_ledger(
    ledger_path: &Path,
    file_str: &str,
    summary: &TranscriptSummary,
    subagents: &[SubagentRecord],
) -> Result<(), String> {
    if summary.steps_with_usage == 0 && subagents.is_empty() {
        return Ok(());
    }
    if let Some(parent) = ledger_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("failed to create ledger dir: {e}"))?;
        }
    }
    let mut f = OpenOptions::new()
        .create(true)
        .append(true)
        .open(ledger_path)
        .map_err(|e| format!("failed to open ledger file: {e}"))?;

    for rec in subagents {
        let mut obj = BTreeMap::new();
        obj.insert("kind".to_string(), Json::Str(rec.tool.clone()));
        obj.insert("file".to_string(), Json::Str(file_str.to_string()));
        if let Some(ref cid) = rec.conversation_id {
            obj.insert("conversationId".to_string(), Json::Str(cid.clone()));
        }
        if let Some(ref agent) = rec.agent_type {
            obj.insert("agent_type".to_string(), Json::Str(agent.clone()));
        }
        writeln!(f, "{}", Json::Obj(obj).to_json_string())
            .map_err(|e| format!("failed to write ledger record: {e}"))?;
    }

    if summary.steps_with_usage > 0 {
        let mut obj = BTreeMap::new();
        obj.insert("kind".to_string(), Json::Str("usage".to_string()));
        obj.insert("file".to_string(), Json::Str(file_str.to_string()));
        obj.insert(
            "steps_with_usage".to_string(),
            Json::Num(summary.steps_with_usage as f64),
        );
        obj.insert(
            "input_tokens".to_string(),
            Json::Num(summary.input_tokens as f64),
        );
        obj.insert(
            "output_tokens".to_string(),
            Json::Num(summary.output_tokens as f64),
        );
        obj.insert(
            "cache_read_tokens".to_string(),
            Json::Num(summary.cache_read_tokens as f64),
        );
        obj.insert(
            "cache_write_tokens".to_string(),
            Json::Num(summary.cache_write_tokens as f64),
        );
        writeln!(f, "{}", Json::Obj(obj).to_json_string())
            .map_err(|e| format!("failed to write ledger usage: {e}"))?;
    }

    Ok(())
}

pub fn index_transcript(
    transcript_path: &Path,
    state_path: Option<&Path>,
    out_ledger_path: Option<&Path>,
) -> Result<TranscriptSummary, String> {
    let start = Instant::now();
    let mut file = File::open(transcript_path)
        .map_err(|e| format!("cannot open '{}': {e}", transcript_path.display()))?;
    let file_len = file
        .metadata()
        .map_err(|e| format!("cannot stat '{}': {e}", transcript_path.display()))?
        .len();

    let saved_offset = state_path.map(read_saved_offset).unwrap_or(0);
    let prev_offset = if saved_offset > file_len {
        0
    } else {
        saved_offset
    };

    file.seek(SeekFrom::Start(prev_offset))
        .map_err(|e| format!("cannot seek '{}': {e}", transcript_path.display()))?;

    let mut reader = BufReader::with_capacity(64 * 1024, file);
    let mut buf = Vec::with_capacity(4096);
    let mut bytes_read: u64 = 0;
    let mut new_lines: u64 = 0;
    let mut steps_with_usage: u64 = 0;
    let mut input_tokens: u64 = 0;
    let mut output_tokens: u64 = 0;
    let mut cache_read_tokens: u64 = 0;
    let mut cache_write_tokens: u64 = 0;
    let mut subagents: Vec<SubagentRecord> = Vec::new();
    let mut seen_conv_ids: HashSet<String> = HashSet::new();

    loop {
        buf.clear();
        let n = reader
            .read_until(b'\n', &mut buf)
            .map_err(|e| format!("read error: {e}"))?;
        if n == 0 {
            break;
        }
        bytes_read += n as u64;

        let line = match std::str::from_utf8(&buf) {
            Ok(s) => s.trim(),
            Err(_) => continue,
        };
        if line.is_empty() {
            continue;
        }
        new_lines += 1;

        if let Ok(parsed) = crate::json::parse(line) {
            if let Some((inp, out, cr, cw)) = extract_usage_from_line(&parsed) {
                steps_with_usage += 1;
                input_tokens = input_tokens.saturating_add(inp);
                output_tokens = output_tokens.saturating_add(out);
                cache_read_tokens = cache_read_tokens.saturating_add(cr);
                cache_write_tokens = cache_write_tokens.saturating_add(cw);
            }
            collect_subagents(&parsed, &mut subagents, &mut seen_conv_ids);
        }
    }

    let new_offset = prev_offset + bytes_read;
    let file_str = transcript_path.to_string_lossy().to_string();

    if let Some(sp) = state_path {
        write_saved_offset(sp, &file_str, new_offset)?;
    }

    let summary = TranscriptSummary {
        file: file_str.clone(),
        prev_offset,
        new_offset,
        new_lines,
        steps_with_usage,
        input_tokens,
        output_tokens,
        cache_read_tokens,
        cache_write_tokens,
        subagents_found: subagents.len() as u64,
        elapsed_ms: start.elapsed().as_millis() as u64,
    };

    if let Some(lp) = out_ledger_path {
        append_ledger(lp, &file_str, &summary, &subagents)?;
    }

    Ok(summary)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GraphMatch {
    pub id: String,
    pub label: String,
    pub node_type: String,
    pub path: String,
}

impl GraphMatch {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert("id".to_string(), Json::Str(self.id.clone()));
        m.insert("label".to_string(), Json::Str(self.label.clone()));
        m.insert("type".to_string(), Json::Str(self.node_type.clone()));
        m.insert("path".to_string(), Json::Str(self.path.clone()));
        Json::Obj(m)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GraphSearchResult {
    pub graph: String,
    pub query: String,
    pub matches: Vec<GraphMatch>,
    pub elapsed_ms: u64,
}

impl GraphSearchResult {
    pub fn to_json(&self) -> Json {
        let mut m = BTreeMap::new();
        m.insert("graph".to_string(), Json::Str(self.graph.clone()));
        m.insert("query".to_string(), Json::Str(self.query.clone()));
        m.insert(
            "matches".to_string(),
            Json::Arr(self.matches.iter().map(GraphMatch::to_json).collect()),
        );
        m.insert("elapsed_ms".to_string(), Json::Num(self.elapsed_ms as f64));
        Json::Obj(m)
    }
}

fn run_graph(args: &[String]) -> i32 {
    let mut query: Option<String> = None;
    let mut root = ".".to_string();
    let mut graph = "central".to_string();
    let mut limit: usize = 50;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--root" => {
                i += 1;
                if i >= args.len() {
                    eprintln!("forma-core index graph: --root requires a directory");
                    return 2;
                }
                root = args[i].clone();
            }
            "--graph" => {
                i += 1;
                if i >= args.len() {
                    eprintln!("forma-core index graph: --graph requires a name");
                    return 2;
                }
                graph = args[i].clone();
            }
            "--limit" => {
                i += 1;
                if i >= args.len() {
                    eprintln!("forma-core index graph: --limit requires a number");
                    return 2;
                }
                match args[i].parse::<usize>() {
                    Ok(n) => limit = n,
                    Err(_) => {
                        eprintln!("forma-core index graph: invalid --limit '{}'", args[i]);
                        return 2;
                    }
                }
            }
            "--help" | "-h" => {
                print_usage();
                return 0;
            }
            arg if arg.starts_with('-') => {
                eprintln!("forma-core index graph: unknown flag '{arg}'");
                return 2;
            }
            arg => {
                if query.is_none() {
                    query = Some(arg.to_string());
                } else {
                    eprintln!("forma-core index graph: unexpected positional argument '{arg}'");
                    return 2;
                }
            }
        }
        i += 1;
    }

    let q = match query {
        Some(q) => q,
        None => {
            eprintln!("forma-core index graph: missing <query>");
            return 2;
        }
    };

    if graph.is_empty()
        || graph.contains("..")
        || graph.contains('/')
        || graph.contains('\\')
    {
        eprintln!("forma-core index graph: invalid graph name '{graph}'");
        return 2;
    }

    match search_graph(Path::new(&root), &graph, &q, limit) {
        Ok(res) => {
            println!("{}", res.to_json().to_json_string());
            0
        }
        Err(err) => {
            eprintln!("forma-core index graph: {err}");
            1
        }
    }
}

struct ByteScanner<R: Read> {
    reader: BufReader<R>,
}

impl<R: Read> ByteScanner<R> {
    fn new(inner: R) -> Self {
        Self {
            reader: BufReader::with_capacity(64 * 1024, inner),
        }
    }

    #[inline]
    fn next_byte(&mut self) -> Result<Option<u8>, String> {
        let buf = self
            .reader
            .fill_buf()
            .map_err(|e| format!("read error: {e}"))?;
        if buf.is_empty() {
            return Ok(None);
        }
        let b = buf[0];
        self.reader.consume(1);
        Ok(Some(b))
    }

    #[inline]
    fn skip_ws(&mut self) -> Result<Option<u8>, String> {
        loop {
            let b = match self.next_byte()? {
                Some(b) => b,
                None => return Ok(None),
            };
            if !matches!(b, b' ' | b'\t' | b'\n' | b'\r') {
                return Ok(Some(b));
            }
        }
    }

    fn read_json_string_raw(&mut self, out: &mut Vec<u8>) -> Result<bool, String> {
        out.clear();
        let mut escaped = false;
        loop {
            let b = match self.next_byte()? {
                Some(b) => b,
                None => return Ok(false),
            };
            if escaped {
                out.push(b);
                escaped = false;
            } else if b == b'\\' {
                out.push(b);
                escaped = true;
            } else if b == b'"' {
                return Ok(true);
            } else {
                out.push(b);
            }
        }
    }

    fn seek_nodes_array(&mut self) -> Result<bool, String> {
        let mut depth: usize = 0;
        let mut key_buf = Vec::with_capacity(64);
        let mut expecting_key_at_depth1 = false;

        loop {
            let b = match self.skip_ws()? {
                Some(b) => b,
                None => return Ok(false),
            };

            match b {
                b'{' => {
                    depth += 1;
                    if depth == 1 {
                        expecting_key_at_depth1 = true;
                    }
                }
                b'}' => {
                    depth = depth.saturating_sub(1);
                    if depth == 0 {
                        return Ok(false);
                    }
                    expecting_key_at_depth1 = false;
                }
                b',' if depth == 1 => {
                    expecting_key_at_depth1 = true;
                }
                b'"' => {
                    if !self.read_json_string_raw(&mut key_buf)? {
                        return Ok(false);
                    }
                    if depth == 1 && expecting_key_at_depth1 {
                        expecting_key_at_depth1 = false;
                        if key_buf.as_slice() == b"nodes"
                            && self.skip_ws()? == Some(b':')
                            && self.skip_ws()? == Some(b'[')
                        {
                            return Ok(true);
                        }
                    }
                }
                _ => {
                    if depth == 1 {
                        expecting_key_at_depth1 = false;
                    }
                }
            }
        }
    }

    fn read_next_node_object(&mut self, out: &mut Vec<u8>) -> Result<bool, String> {
        out.clear();
        loop {
            let b = match self.skip_ws()? {
                Some(b) => b,
                None => return Ok(false),
            };
            match b {
                b',' => continue,
                b']' => return Ok(false),
                b'{' => {
                    out.push(b'{');
                    break;
                }
                _ => return Err(format!("unexpected byte '{}' in nodes array", b as char)),
            }
        }

        let mut depth: usize = 1;
        let mut in_string = false;
        let mut escaped = false;

        while depth > 0 {
            let buf = self
                .reader
                .fill_buf()
                .map_err(|e| format!("read error: {e}"))?;
            if buf.is_empty() {
                return Err("unexpected EOF inside node object".to_string());
            }

            let mut consumed = 0;
            for &b in buf {
                consumed += 1;
                out.push(b);
                if in_string {
                    if escaped {
                        escaped = false;
                    } else if b == b'\\' {
                        escaped = true;
                    } else if b == b'"' {
                        in_string = false;
                    }
                } else {
                    match b {
                        b'"' => in_string = true,
                        b'{' => depth += 1,
                        b'}' => {
                            depth -= 1;
                            if depth == 0 {
                                break;
                            }
                        }
                        _ => {}
                    }
                }
            }
            self.reader.consume(consumed);
        }

        Ok(true)
    }
}

fn contains_ascii_ci(haystack: &[u8], needle_lower: &[u8]) -> bool {
    if needle_lower.is_empty() {
        return true;
    }
    if needle_lower.len() > haystack.len() {
        return false;
    }
    let first = needle_lower[0];
    let limit = haystack.len() - needle_lower.len();
    let mut i = 0;
    while i <= limit {
        if haystack[i].to_ascii_lowercase() == first {
            let mut matched = true;
            for j in 1..needle_lower.len() {
                if haystack[i + j].to_ascii_lowercase() != needle_lower[j] {
                    matched = false;
                    break;
                }
            }
            if matched {
                return true;
            }
        }
        i += 1;
    }
    false
}

fn contains_bytes(haystack: &[u8], needle: &[u8]) -> bool {
    if needle.is_empty() || needle.len() > haystack.len() {
        return false;
    }
    haystack.windows(needle.len()).any(|w| w == needle)
}

pub fn search_graph_file(
    graph_path: &Path,
    graph_name: &str,
    query: &str,
    limit: usize,
) -> Result<GraphSearchResult, String> {
    let start = Instant::now();
    let file = File::open(graph_path)
        .map_err(|e| format!("cannot open '{}': {e}", graph_path.display()))?;

    let mut matches = Vec::new();
    if limit == 0 {
        return Ok(GraphSearchResult {
            graph: graph_name.to_string(),
            query: query.to_string(),
            matches,
            elapsed_ms: start.elapsed().as_millis() as u64,
        });
    }

    let query_lower = query.to_lowercase();
    let query_is_ascii = query_lower.is_ascii();
    let query_lower_bytes = query_lower.as_bytes();

    let mut scanner = ByteScanner::new(file);
    if !scanner.seek_nodes_array()? {
        return Ok(GraphSearchResult {
            graph: graph_name.to_string(),
            query: query.to_string(),
            matches,
            elapsed_ms: start.elapsed().as_millis() as u64,
        });
    }

    let mut node_buf = Vec::with_capacity(2048);
    while scanner.read_next_node_object(&mut node_buf)? {
        if !query_lower.is_empty()
            && query_is_ascii
            && !contains_bytes(&node_buf, b"\\u")
            && !contains_ascii_ci(&node_buf, query_lower_bytes)
        {
            continue;
        }

        let node_str = match std::str::from_utf8(&node_buf) {
            Ok(s) => s,
            Err(_) => continue,
        };
        let node = match crate::json::parse(node_str) {
            Ok(v) => v,
            Err(_) => continue,
        };

        let id = node.get("id").and_then(Json::as_str).unwrap_or("");
        let label = node.get("label").and_then(Json::as_str).unwrap_or("");
        let node_type = node.get("type").and_then(Json::as_str).unwrap_or("");
        let path = node
            .get("path")
            .or_else(|| node.get("source_file"))
            .or_else(|| node.get("file"))
            .and_then(Json::as_str)
            .unwrap_or("");

        let is_match = query_lower.is_empty()
            || id.to_lowercase().contains(&query_lower)
            || label.to_lowercase().contains(&query_lower)
            || node_type.to_lowercase().contains(&query_lower)
            || path.to_lowercase().contains(&query_lower);

        if is_match {
            matches.push(GraphMatch {
                id: id.to_string(),
                label: label.to_string(),
                node_type: node_type.to_string(),
                path: path.to_string(),
            });
            if matches.len() >= limit {
                break;
            }
        }
    }

    Ok(GraphSearchResult {
        graph: graph_name.to_string(),
        query: query.to_string(),
        matches,
        elapsed_ms: start.elapsed().as_millis() as u64,
    })
}

pub fn search_graph(
    root: &Path,
    graph_name: &str,
    query: &str,
    limit: usize,
) -> Result<GraphSearchResult, String> {
    let graph_path: PathBuf = root
        .join(".forma")
        .join("living")
        .join("graphs")
        .join(graph_name)
        .join("graph.json");
    search_graph_file(&graph_path, graph_name, query, limit)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_SEQ: AtomicU64 = AtomicU64::new(0);

    fn temp_test_dir(tag: &str) -> PathBuf {
        let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        let dir = std::env::temp_dir().join(format!("forma_index_test_{tag}_{pid}_{seq}"));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }

    #[test]
    fn transcript_incremental_across_two_appends() {
        let dir = temp_test_dir("incremental");
        let transcript = dir.join("session.jsonl");
        let state = dir.join("offset.json");

        let chunk1 = concat!(
            r#"{"type":"PLANNER_RESPONSE","usage":{"input_tokens":100,"output_tokens":25,"cache_read_tokens":40}}"#,
            "\n",
            r#"{"type":"USER_INPUT","text":"hello"}"#,
            "\n"
        );
        fs::write(&transcript, chunk1).unwrap();

        let s1 = index_transcript(&transcript, Some(&state), None).unwrap();
        assert_eq!(s1.prev_offset, 0);
        assert_eq!(s1.new_offset, chunk1.len() as u64);
        assert_eq!(s1.new_lines, 2);
        assert_eq!(s1.steps_with_usage, 1);
        assert_eq!(s1.input_tokens, 100);
        assert_eq!(s1.output_tokens, 25);
        assert_eq!(s1.cache_read_tokens, 40);

        let chunk2 = concat!(
            r#"{"type":"PLANNER_RESPONSE","usage":{"input_tokens":250,"output_tokens":60,"cache_read_tokens":90,"cache_write_tokens":15}}"#,
            "\n"
        );
        {
            let mut f = OpenOptions::new().append(true).open(&transcript).unwrap();
            f.write_all(chunk2.as_bytes()).unwrap();
        }

        let s2 = index_transcript(&transcript, Some(&state), None).unwrap();
        assert_eq!(s2.prev_offset, chunk1.len() as u64);
        assert_eq!(s2.new_offset, (chunk1.len() + chunk2.len()) as u64);
        assert_eq!(s2.new_lines, 1);
        assert_eq!(s2.steps_with_usage, 1);
        assert_eq!(s2.input_tokens, 250);
        assert_eq!(s2.output_tokens, 60);
        assert_eq!(s2.cache_read_tokens, 90);
        assert_eq!(s2.cache_write_tokens, 15);

        // Third run with no new bytes parses 0 lines.
        let s3 = index_transcript(&transcript, Some(&state), None).unwrap();
        assert_eq!(s3.prev_offset, s2.new_offset);
        assert_eq!(s3.new_offset, s2.new_offset);
        assert_eq!(s3.new_lines, 0);
        assert_eq!(s3.steps_with_usage, 0);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn transcript_truncation_resets_offset_to_zero() {
        let dir = temp_test_dir("truncate");
        let transcript = dir.join("rotated.jsonl");
        let state = dir.join("state.json");

        let large = concat!(
            r#"{"type":"PLANNER_RESPONSE","usage":{"input_tokens":500,"output_tokens":100}}"#,
            "\n",
            r#"{"type":"PLANNER_RESPONSE","usage":{"input_tokens":600,"output_tokens":120}}"#,
            "\n"
        );
        fs::write(&transcript, large).unwrap();
        let s1 = index_transcript(&transcript, Some(&state), None).unwrap();
        assert_eq!(s1.new_offset, large.len() as u64);

        // Simulate file rotation / truncation to a smaller file.
        let rotated = r#"{"usage":{"input_tokens":77,"output_tokens":11}}"#.to_string() + "\n";
        assert!(rotated.len() < large.len());
        fs::write(&transcript, &rotated).unwrap();

        let s2 = index_transcript(&transcript, Some(&state), None).unwrap();
        assert_eq!(s2.prev_offset, 0);
        assert_eq!(s2.new_offset, rotated.len() as u64);
        assert_eq!(s2.new_lines, 1);
        assert_eq!(s2.input_tokens, 77);
        assert_eq!(s2.output_tokens, 11);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn transcript_token_aggregation_multiple_shapes() {
        let dir = temp_test_dir("tokens");
        let transcript = dir.join("mixed.jsonl");

        let content = concat!(
            r#"{"type":"PLANNER_RESPONSE","usage":{"input_tokens":1000,"output_tokens":200,"cache_read_tokens":500,"cache_write_tokens":50}}"#,
            "\n",
            r#"{"message":{"usage":{"input_tokens":300,"output_tokens":80,"cache_read_input_tokens":120,"cache_creation_input_tokens":30}}}"#,
            "\n",
            r#"{"plannerResponse":{"usageMetadata":{"promptTokenCount":400,"candidatesTokenCount":90,"cachedContentTokenCount":80}}}"#,
            "\n",
            r#"not-valid-json-line"#,
            "\n"
        );
        fs::write(&transcript, content).unwrap();

        let s = index_transcript(&transcript, None, None).unwrap();
        assert_eq!(s.new_lines, 4);
        assert_eq!(s.steps_with_usage, 3);
        assert_eq!(s.input_tokens, 1700);
        assert_eq!(s.output_tokens, 370);
        assert_eq!(s.cache_read_tokens, 700);
        assert_eq!(s.cache_write_tokens, 80);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn transcript_extracts_subagents_and_writes_ledger() {
        let dir = temp_test_dir("subagents");
        let transcript = dir.join("subagents.jsonl");
        let ledger = dir.join("out").join("calls.jsonl");

        let content = concat!(
            r#"{"type":"TOOL_CALL","name":"invoke_subagent","conversationId":"conv-alpha-1","arguments":{"agent_type":"run-rust"}}"#,
            "\n",
            r#"{"type":"TOOL_RESULT","conversationId":"conv-beta-2"}"#,
            "\n",
            r#"{"type":"PLANNER_RESPONSE","usage":{"input_tokens":120,"output_tokens":30}}"#,
            "\n"
        );
        fs::write(&transcript, content).unwrap();

        let s = index_transcript(&transcript, None, Some(&ledger)).unwrap();
        assert_eq!(s.subagents_found, 2);
        assert_eq!(s.steps_with_usage, 1);

        let ledger_text = fs::read_to_string(&ledger).unwrap();
        let ledger_lines: Vec<&str> = ledger_text.lines().collect();
        assert_eq!(ledger_lines.len(), 3);
        let first = crate::json::parse(ledger_lines[0]).unwrap();
        assert_eq!(first.get("kind").and_then(Json::as_str), Some("invoke_subagent"));
        assert_eq!(
            first.get("conversationId").and_then(Json::as_str),
            Some("conv-alpha-1")
        );
        assert_eq!(
            first.get("agent_type").and_then(Json::as_str),
            Some("run-rust")
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn graph_search_matches_fields_case_insensitively() {
        let dir = temp_test_dir("graph_basic");
        let gdir = dir
            .join(".forma")
            .join("living")
            .join("graphs")
            .join("board");
        fs::create_dir_all(&gdir).unwrap();
        let gpath = gdir.join("graph.json");

        let graph_json = r#"{
            "built": "2026-01-01T00:00:00Z",
            "nodes": [
                {"id": "card-101", "label": "Native Core Engine", "type": "card", "source_file": "features/card-101.md"},
                {"id": "card-102", "label": "Dashboard Layout", "type": "card", "path": "features/card-102.md"},
                {"id": "goal-alpha", "label": "Alpha Milestone", "type": "goal", "file": "goals/alpha.md"}
            ],
            "edges": [
                {"source": "card-101", "target": "goal-alpha", "type": "belongs_to"}
            ]
        }"#;
        fs::write(&gpath, graph_json).unwrap();

        let res = search_graph(&dir, "board", "native core", 10).unwrap();
        assert_eq!(res.graph, "board");
        assert_eq!(res.matches.len(), 1);
        assert_eq!(res.matches[0].id, "card-101");
        assert_eq!(res.matches[0].node_type, "card");
        assert_eq!(res.matches[0].path, "features/card-101.md");

        let res_type = search_graph(&dir, "board", "card", 1).unwrap();
        assert_eq!(res_type.matches.len(), 1);
        assert_eq!(res_type.matches[0].id, "card-101");

        let res_all = search_graph(&dir, "board", "features/", 10).unwrap();
        assert_eq!(res_all.matches.len(), 2);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn graph_search_handles_nested_objects_and_edges_before_nodes() {
        let dir = temp_test_dir("graph_nested");
        let gdir = dir
            .join(".forma")
            .join("living")
            .join("graphs")
            .join("central");
        fs::create_dir_all(&gdir).unwrap();
        let gpath = gdir.join("graph.json");

        let graph_json = r#"{
            "edges": [
                {"source": "x", "target": "y", "meta": {"nodes": "decoy"}}
            ],
            "nodes": [
                {
                    "id": "mod:index",
                    "label": "Streaming \"Graph\" Indexer",
                    "type": "module",
                    "meta": {"nested": {"braces": "{not a node}"}},
                    "path": "src/index.rs"
                },
                {
                    "id": "mod:other",
                    "label": "Other Module",
                    "type": "module",
                    "path": "src/other.rs"
                }
            ]
        }"#;
        fs::write(&gpath, graph_json).unwrap();

        let res = search_graph(&dir, "central", "streaming", 10).unwrap();
        assert_eq!(res.matches.len(), 1);
        assert_eq!(res.matches[0].id, "mod:index");
        assert_eq!(res.matches[0].label, "Streaming \"Graph\" Indexer");
        assert_eq!(res.matches[0].path, "src/index.rs");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cli_run_rejects_invalid_args() {
        assert_eq!(run(&[]), 2);
        assert_eq!(run(&["unknown".to_string()]), 2);
        assert_eq!(run(&["transcript".to_string()]), 2);
        assert_eq!(run(&["graph".to_string()]), 2);
        assert_eq!(
            run(&[
                "graph".to_string(),
                "q".to_string(),
                "--graph".to_string(),
                "../escape".to_string()
            ]),
            2
        );
    }
}
