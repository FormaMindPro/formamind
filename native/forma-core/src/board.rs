// Parallel read-only board invariant scanner for forma-core.
// Pure ASCII, standard library only plus crate::json.

use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Instant;

use crate::json::Json;

const ALLOWED_STATUSES: [&str; 5] = ["backlog", "todo", "in-progress", "review", "done"];
const ZONE_NAMES: [&str; 4] = ["Task", "Kit", "History", "Result"];
// Known non-English zone heading aliases (pure ASCII via Unicode escapes).
const LOCALIZED_ZONE_ALIASES: [&str; 4] = [
    "\u{0417}\u{0430}\u{0434}\u{0430}\u{0447}\u{0430}",
    "\u{0421}\u{043d}\u{0430}\u{0440}\u{044f}\u{0436}\u{0435}\u{043d}\u{0438}\u{0435}",
    "\u{0418}\u{0441}\u{0442}\u{043e}\u{0440}\u{0438}\u{044f}",
    "\u{0420}\u{0435}\u{0437}\u{0443}\u{043b}\u{044c}\u{0442}\u{0430}\u{0442}",
];

struct Config {
    root: PathBuf,
    card_filters: Vec<String>,
    json_out: bool,
    show_help: bool,
}

struct CardEntry {
    path: PathBuf,
    filename: String,
    number: Option<String>,
    is_done_dir: bool,
}

struct WorkerStats {
    live: usize,
    done: usize,
    core_queue: usize,
    findings: Vec<String>,
}

impl WorkerStats {
    fn new() -> Self {
        Self {
            live: 0,
            done: 0,
            core_queue: 0,
            findings: Vec::new(),
        }
    }
}

pub struct BoardReport {
    pub cards: usize,
    pub live: usize,
    pub done: usize,
    pub core_queue: usize,
    pub elapsed_ms: f64,
    pub findings: Vec<String>,
}

impl BoardReport {
    pub fn to_json(&self) -> Json {
        let mut map = BTreeMap::new();
        map.insert("cards".to_string(), Json::Num(self.cards as f64));
        map.insert("live".to_string(), Json::Num(self.live as f64));
        map.insert("done".to_string(), Json::Num(self.done as f64));
        map.insert("core_queue".to_string(), Json::Num(self.core_queue as f64));
        map.insert("elapsed_ms".to_string(), Json::Num(self.elapsed_ms));
        map.insert(
            "findings".to_string(),
            Json::Arr(self.findings.iter().cloned().map(Json::Str).collect()),
        );
        Json::Obj(map)
    }
}

pub fn run(args: &[String]) -> i32 {
    let cfg = match parse_args(args) {
        Ok(c) => c,
        Err(msg) => {
            eprintln!("forma-core board: {msg}");
            eprintln!("Usage: forma-core board [--root <dir>] [--card <NNN>] [--json]");
            return 2;
        }
    };
    if cfg.show_help {
        println!("Usage: forma-core board [--root <dir>] [--card <NNN>] [--json]");
        return 0;
    }

    let report = scan_board(&cfg.root, &cfg.card_filters);
    if cfg.json_out {
        println!("{}", report.to_json().to_json_string());
    } else {
        for f in &report.findings {
            println!("  - {f}");
        }
        println!(
            "board: {} cards ({} live, {} done, core_queue {}), {} finding(s), {} ms",
            report.cards,
            report.live,
            report.done,
            report.core_queue,
            report.findings.len(),
            report.elapsed_ms
        );
    }

    if report.findings.is_empty() {
        0
    } else {
        1
    }
}

pub fn scan_board(root: &Path, card_filters: &[String]) -> BoardReport {
    let start = Instant::now();
    let board_dir = root.join(".devtool").join("features");
    let entries = discover_cards(&board_dir, card_filters);
    let goal_since = read_goal_since(root);

    let mut findings = check_duplicates(&entries);
    let mut live = 0usize;
    let mut done = 0usize;
    let mut core_queue = 0usize;

    if !entries.is_empty() {
        let max_workers = thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(1)
            .max(1);
        let thread_count = max_workers.min(entries.len());
        let since_ref = goal_since.as_deref();

        if thread_count <= 1 {
            let mut stats = WorkerStats::new();
            for entry in &entries {
                check_card(entry, since_ref, &mut stats);
            }
            live = stats.live;
            done = stats.done;
            core_queue = stats.core_queue;
            findings.extend(stats.findings);
        } else {
            let chunk_size = entries.len().div_ceil(thread_count);
            let results: Vec<WorkerStats> = thread::scope(|scope| {
                let mut handles = Vec::with_capacity(thread_count);
                for chunk in entries.chunks(chunk_size) {
                    handles.push(scope.spawn(move || {
                        let mut stats = WorkerStats::new();
                        for entry in chunk {
                            check_card(entry, since_ref, &mut stats);
                        }
                        stats
                    }));
                }
                let mut out = Vec::with_capacity(handles.len());
                for h in handles {
                    match h.join() {
                        Ok(s) => out.push(s),
                        Err(_) => {
                            let mut err_stats = WorkerStats::new();
                            err_stats
                                .findings
                                .push("worker thread panicked during board scan".to_string());
                            out.push(err_stats);
                        }
                    }
                }
                out
            });
            for stats in results {
                live += stats.live;
                done += stats.done;
                core_queue += stats.core_queue;
                findings.extend(stats.findings);
            }
        }
    }

    let elapsed_ms = ((start.elapsed().as_nanos() as f64) / 10_000.0).round() / 100.0;
    BoardReport {
        cards: live + done,
        live,
        done,
        core_queue,
        elapsed_ms,
        findings,
    }
}

fn parse_args(args: &[String]) -> Result<Config, String> {
    let mut root = PathBuf::from(".");
    let mut card_filters = Vec::new();
    let mut json_out = false;
    let mut show_help = false;

    let mut i = 0usize;
    while i < args.len() {
        let arg = args[i].as_str();
        match arg {
            "--json" => json_out = true,
            "-h" | "--help" => {
                show_help = true;
                return Ok(Config {
                    root,
                    card_filters,
                    json_out,
                    show_help,
                });
            }
            "--root" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "missing value for --root".to_string())?;
                if val.is_empty() {
                    return Err("empty value for --root".to_string());
                }
                root = PathBuf::from(val);
            }
            "--card" => {
                i += 1;
                let val = args
                    .get(i)
                    .ok_or_else(|| "missing value for --card".to_string())?;
                card_filters.push(normalize_card_filter(val)?);
            }
            _ if arg.starts_with("--root=") => {
                let val = &arg["--root=".len()..];
                if val.is_empty() {
                    return Err("empty value for --root".to_string());
                }
                root = PathBuf::from(val);
            }
            _ if arg.starts_with("--card=") => {
                let val = &arg["--card=".len()..];
                card_filters.push(normalize_card_filter(val)?);
            }
            other => return Err(format!("unknown argument '{other}'")),
        }
        i += 1;
    }

    Ok(Config {
        root,
        card_filters,
        json_out,
        show_help,
    })
}

fn normalize_card_filter(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    let stripped = trimmed.strip_prefix("card-").unwrap_or(trimmed);
    let digits_len = stripped
        .bytes()
        .take_while(|b| b.is_ascii_digit())
        .count();
    if digits_len == 0 {
        return Err(format!("invalid card filter '{raw}' (expected digits)"));
    }
    Ok(stripped[..digits_len].to_string())
}

fn trim_leading_zeros(digits: &str) -> &str {
    let t = digits.trim_start_matches('0');
    if t.is_empty() {
        "0"
    } else {
        t
    }
}

fn matches_any_filter(card_num: &str, filters: &[String]) -> bool {
    let norm_num = trim_leading_zeros(card_num);
    filters
        .iter()
        .any(|f| card_num == f.as_str() || norm_num == trim_leading_zeros(f.as_str()))
}

fn is_card_filename(name: &str) -> bool {
    name.starts_with("card-") && name.ends_with(".md")
}

fn extract_card_number(name: &str) -> Option<String> {
    let rest = name.strip_prefix("card-")?;
    let digits_len = rest.bytes().take_while(|b| b.is_ascii_digit()).count();
    if digits_len == 0 {
        None
    } else {
        Some(rest[..digits_len].to_string())
    }
}

fn entry_label(entry: &CardEntry) -> String {
    if entry.is_done_dir {
        format!("done/{}", entry.filename)
    } else {
        entry.filename.clone()
    }
}

fn discover_cards(board_dir: &Path, card_filters: &[String]) -> Vec<CardEntry> {
    let mut entries = Vec::new();
    let mut done_dir: Option<PathBuf> = None;

    collect_dir(board_dir, false, card_filters, &mut entries, &mut done_dir);
    if let Some(ref done_path) = done_dir {
        let mut ignored = None;
        collect_dir(done_path, true, card_filters, &mut entries, &mut ignored);
    }

    entries.sort_by(|a, b| {
        a.is_done_dir
            .cmp(&b.is_done_dir)
            .then_with(|| a.filename.cmp(&b.filename))
    });
    entries
}

fn collect_dir(
    dir: &Path,
    is_done_dir: bool,
    card_filters: &[String],
    out: &mut Vec<CardEntry>,
    done_dir_out: &mut Option<PathBuf>,
) {
    let rd = match fs::read_dir(dir) {
        Ok(rd) => rd,
        Err(_) => return,
    };

    for item in rd.flatten() {
        let name_os = item.file_name();
        let name = match name_os.to_str() {
            Some(s) => s,
            None => continue,
        };
        let ft = match item.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        let path = item.path();

        if !is_done_dir && name == "done" {
            let is_dir = ft.is_dir()
                || (ft.is_symlink() && fs::metadata(&path).map(|m| m.is_dir()).unwrap_or(false));
            if is_dir {
                *done_dir_out = Some(path);
            }
            continue;
        }

        if !is_card_filename(name) {
            continue;
        }

        let is_file = ft.is_file()
            || (ft.is_symlink() && fs::metadata(&path).map(|m| m.is_file()).unwrap_or(false));
        if !is_file {
            continue;
        }

        let number = extract_card_number(name);
        if !card_filters.is_empty() {
            match number.as_deref() {
                Some(num) if matches_any_filter(num, card_filters) => {}
                _ => continue,
            }
        }

        out.push(CardEntry {
            path,
            filename: name.to_string(),
            number,
            is_done_dir,
        });
    }
}

fn read_goal_since(root: &Path) -> Option<String> {
    let path = root.join(".forma").join("living").join("checks.json");
    let raw = fs::read_to_string(path).ok()?;
    let parsed = crate::json::parse(&raw).ok()?;
    let date = parsed.get("goal-label")?.as_str()?;
    if date.len() == 10 && is_iso_date(date) {
        Some(date.to_string())
    } else {
        None
    }
}

fn is_iso_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 10
        && b[0].is_ascii_digit()
        && b[1].is_ascii_digit()
        && b[2].is_ascii_digit()
        && b[3].is_ascii_digit()
        && b[4] == b'-'
        && b[5].is_ascii_digit()
        && b[6].is_ascii_digit()
        && b[7] == b'-'
        && b[8].is_ascii_digit()
        && b[9].is_ascii_digit()
}

fn check_duplicates(entries: &[CardEntry]) -> Vec<String> {
    let mut seen: HashMap<&str, &CardEntry> = HashMap::with_capacity(entries.len());
    let mut findings = Vec::new();

    for entry in entries {
        let num = match entry.number.as_deref() {
            Some(n) => n,
            None => continue,
        };
        if let Some(prev) = seen.insert(num, entry) {
            findings.push(format!(
                "duplicate card number: card-{num}: {} and {}",
                entry_label(prev),
                entry_label(entry)
            ));
        }
    }

    findings
}

fn strip_yaml_scalar(raw: &str) -> Option<&str> {
    let mut s = raw.trim();
    if s.len() >= 2
        && ((s.starts_with('"') && s.ends_with('"')) || (s.starts_with('\'') && s.ends_with('\'')))
    {
        s = &s[1..s.len() - 1];
    }
    let s = s.trim();
    if s.is_empty() || s == "null" {
        None
    } else {
        Some(s)
    }
}

fn is_valid_route_label(label: &str) -> bool {
    matches!(
        label.as_bytes(),
        [b'r', b'o', b'u', b't', b'e', b'-', b'0'..=b'8']
    )
}

fn inspect_label<'a>(
    raw: &'a str,
    route_count: &mut usize,
    invalid_routes: &mut Vec<&'a str>,
    has_valid_goal: &mut bool,
) {
    let label = match strip_yaml_scalar(raw) {
        Some(s) => s,
        None => return,
    };
    if label.starts_with("route-") {
        *route_count += 1;
        if !is_valid_route_label(label) {
            invalid_routes.push(label);
        }
    } else if let Some(rest) = label.strip_prefix("goal-") {
        if !rest.is_empty() {
            *has_valid_goal = true;
        }
    }
}

fn parse_h2_heading(line: &str) -> Option<&str> {
    let bytes = line.as_bytes();
    if bytes.len() >= 3 && bytes[0] == b'#' && bytes[1] == b'#' && (bytes[2] == b' ' || bytes[2] == b'\t') {
        Some(line[2..].trim())
    } else {
        None
    }
}

fn check_card(entry: &CardEntry, goal_since: Option<&str>, stats: &mut WorkerStats) {
    if entry.is_done_dir {
        stats.done += 1;
    } else {
        stats.live += 1;
    }

    let label = entry_label(entry);
    let raw = match fs::read_to_string(&entry.path) {
        Ok(s) => s,
        Err(err) => {
            stats
                .findings
                .push(format!("{label}: failed to read file: {err}"));
            return;
        }
    };
    let text = raw.strip_prefix('\u{FEFF}').unwrap_or(&raw);

    let mut status: Option<&str> = None;
    let mut assignee: Option<&str> = None;
    let mut created_day: Option<&str> = None;
    let mut route_count = 0usize;
    let mut invalid_routes: Vec<&str> = Vec::new();
    let mut has_valid_goal = false;

    let mut zone_pos: [Option<usize>; 4] = [None; 4];
    let mut localized_zone: [Option<&str>; 4] = [None; 4];

    let mut in_frontmatter = false;
    let mut fm_done = false;
    let mut in_labels_block = false;
    let mut in_fence = false;

    for (line_idx, line) in text.lines().enumerate() {
        if !fm_done {
            if line_idx == 0 {
                if line.trim_end() == "---" {
                    in_frontmatter = true;
                    continue;
                }
                fm_done = true;
            } else if in_frontmatter {
                if line.trim_end() == "---" {
                    in_frontmatter = false;
                    in_labels_block = false;
                    fm_done = true;
                    continue;
                }
                if in_labels_block {
                    let trimmed = line.trim();
                    if let Some(item) = trimmed.strip_prefix("- ") {
                        inspect_label(item, &mut route_count, &mut invalid_routes, &mut has_valid_goal);
                        continue;
                    }
                    if trimmed.is_empty() {
                        continue;
                    }
                    in_labels_block = false;
                }
                if let Some(colon) = line.find(':') {
                    let key = &line[..colon];
                    if !key.is_empty()
                        && key
                            .bytes()
                            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
                    {
                        let val = &line[colon + 1..];
                        match key {
                            "status" => status = strip_yaml_scalar(val),
                            "assignee" => assignee = strip_yaml_scalar(val),
                            "created" => {
                                if let Some(s) = strip_yaml_scalar(val) {
                                    if s.len() >= 10 && is_iso_date(&s[..10]) {
                                        created_day = Some(&s[..10]);
                                    }
                                }
                            }
                            "labels" => {
                                let vt = val.trim();
                                if vt.starts_with('[') && vt.ends_with(']') {
                                    let inner = &vt[1..vt.len() - 1];
                                    for item in inner.split(',') {
                                        inspect_label(
                                            item,
                                            &mut route_count,
                                            &mut invalid_routes,
                                            &mut has_valid_goal,
                                        );
                                    }
                                } else if vt.is_empty() {
                                    in_labels_block = true;
                                }
                            }
                            _ => {}
                        }
                    }
                }
                continue;
            }
        }

        let trimmed_start = line.trim_start();
        if trimmed_start.starts_with("```") || trimmed_start.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence {
            continue;
        }

        if let Some(heading) = parse_h2_heading(line) {
            let mut matched = false;
            for (idx, zone_name) in ZONE_NAMES.iter().enumerate() {
                if heading == *zone_name {
                    if zone_pos[idx].is_none() {
                        zone_pos[idx] = Some(line_idx);
                    }
                    matched = true;
                    break;
                }
            }
            if !matched {
                for (idx, alias) in LOCALIZED_ZONE_ALIASES.iter().enumerate() {
                    if heading == *alias {
                        if localized_zone[idx].is_none() {
                            localized_zone[idx] = Some(heading);
                        }
                        break;
                    }
                }
            }
        }
    }

    match status {
        Some(s) if ALLOWED_STATUSES.contains(&s) => {}
        Some(s) => stats.findings.push(format!(
            "{label}: invalid status '{s}' (expected backlog|todo|in-progress|review|done)"
        )),
        None => stats.findings.push(format!(
            "{label}: missing status (expected backlog|todo|in-progress|review|done)"
        )),
    }

    if entry.is_done_dir && status == Some("done") && assignee == Some("Core") {
        stats.core_queue += 1;
    }

    let mut all_present = true;
    for idx in 0..4 {
        if let Some(loc) = localized_zone[idx] {
            stats.findings.push(format!(
                "{label}: non-English zone heading '## {loc}' (expected '## {}')",
                ZONE_NAMES[idx]
            ));
        }
        if zone_pos[idx].is_none() {
            all_present = false;
            if localized_zone[idx].is_none() {
                stats.findings.push(format!(
                    "{label}: missing required zone '## {}'",
                    ZONE_NAMES[idx]
                ));
            }
        }
    }
    if all_present {
        let p0 = zone_pos[0].unwrap_or(0);
        let p1 = zone_pos[1].unwrap_or(0);
        let p2 = zone_pos[2].unwrap_or(0);
        let p3 = zone_pos[3].unwrap_or(0);
        if !(p0 < p1 && p1 < p2 && p2 < p3) {
            stats.findings.push(format!(
                "{label}: zones out of order (expected ## Task, ## Kit, ## History, ## Result)"
            ));
        }
    }

    for bad in invalid_routes {
        stats.findings.push(format!(
            "{label}: invalid route label '{bad}' (expected route-0..route-8)"
        ));
    }
    if route_count > 1 {
        stats.findings.push(format!(
            "{label}: multiple route labels ({route_count}, expected at most 1)"
        ));
    }

    let is_modern = match goal_since {
        Some(since) => matches!(created_day, Some(d) if d >= since),
        None => true,
    };
    if is_modern && !has_valid_goal {
        stats.findings.push(format!(
            "{label}: missing goal-* label (expected at least 1)"
        ));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static TEMP_SEQ: AtomicU64 = AtomicU64::new(0);

    struct TempBoard {
        root: PathBuf,
    }

    impl TempBoard {
        fn new(tag: &str) -> Self {
            let seq = TEMP_SEQ.fetch_add(1, Ordering::Relaxed);
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let pid = std::process::id();
            let root = std::env::temp_dir().join(format!("forma-board-test-{tag}-{pid}-{nanos}-{seq}"));
            fs::create_dir_all(root.join(".devtool").join("features").join("done")).unwrap();
            Self { root }
        }

        fn write_card(&self, done: bool, num: u32, slug: &str, content: &str) -> String {
            let name = format!("card-{num}-{slug}.md");
            let dir = if done {
                self.root.join(".devtool").join("features").join("done")
            } else {
                self.root.join(".devtool").join("features")
            };
            fs::write(dir.join(&name), content).unwrap();
            name
        }

        fn write_checks_json(&self, content: &str) {
            let dir = self.root.join(".forma").join("living");
            fs::create_dir_all(&dir).unwrap();
            fs::write(dir.join("checks.json"), content).unwrap();
        }
    }

    impl Drop for TempBoard {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.root);
        }
    }

    fn make_card(status: &str, assignee: &str, created: &str, labels: &str, body: &str) -> String {
        format!(
            "---\nid: \"sample\"\nstatus: {status}\nassignee: {assignee}\ncreated: \"{created}T00:00:00.000Z\"\nlabels: {labels}\n---\n# sample\n\n{body}\n"
        )
    }

    fn valid_body() -> &'static str {
        "## Task\nsample task\n\n## Kit\n\n## History\n- log\n\n## Result\nok"
    }

    fn args(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn valid_board_zero_findings() {
        let tb = TempBoard::new("valid");
        tb.write_card(
            false,
            900 + 1,
            "alpha",
            &make_card(
                "\"todo\"",
                "\"Run\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            true,
            900 + 2,
            "beta",
            &make_card(
                "\"done\"",
                "null",
                "2026-12-02",
                "[\"goal-beta\", \"route-0\"]",
                valid_body(),
            ),
        );

        let report = scan_board(&tb.root, &[]);
        assert_eq!(report.cards, 2);
        assert_eq!(report.live, 1);
        assert_eq!(report.done, 1);
        assert_eq!(report.core_queue, 0);
        assert!(report.findings.is_empty(), "unexpected: {:?}", report.findings);

        let json_str = report.to_json().to_json_string();
        let parsed = crate::json::parse(&json_str).unwrap();
        assert_eq!(parsed.get("cards").and_then(|v| v.as_f64()), Some(2.0));
        assert_eq!(parsed.get("live").and_then(|v| v.as_f64()), Some(1.0));
        assert_eq!(parsed.get("done").and_then(|v| v.as_f64()), Some(1.0));
        assert_eq!(parsed.get("core_queue").and_then(|v| v.as_f64()), Some(0.0));
        assert!(parsed.get("elapsed_ms").and_then(|v| v.as_f64()).is_some());
        assert_eq!(parsed.get("findings").and_then(|v| v.as_arr()).map(|a| a.len()), Some(0));

        let root_str = tb.root.to_str().unwrap();
        assert_eq!(run(&args(&["--root", root_str, "--json"])), 0);
    }

    #[test]
    fn bad_status_reported() {
        let tb = TempBoard::new("status");
        tb.write_card(
            false,
            900 + 3,
            "bad-status",
            &make_card(
                "\"completed\"",
                "\"Run\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            false,
            900 + 4,
            "no-status",
            "---\nassignee: \"Run\"\nlabels: [\"goal-alpha\"]\n---\n\n## Task\nx\n## Kit\n## History\n## Result\n",
        );

        let report = scan_board(&tb.root, &[]);
        assert_eq!(report.cards, 2);
        assert!(
            report.findings.iter().any(|f| f.contains("invalid status 'completed'")),
            "findings: {:?}",
            report.findings
        );
        assert!(
            report.findings.iter().any(|f| f.contains("missing status")),
            "findings: {:?}",
            report.findings
        );

        let root_str = tb.root.to_str().unwrap();
        assert_eq!(run(&args(&["--root", root_str])), 1);
    }

    #[test]
    fn duplicate_card_number_across_live_and_done() {
        let tb = TempBoard::new("dup");
        let dup_num = 900 + 5;
        tb.write_card(
            false,
            dup_num,
            "live-copy",
            &make_card(
                "\"in-progress\"",
                "\"Run\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-7\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            true,
            dup_num,
            "done-copy",
            &make_card(
                "\"done\"",
                "null",
                "2026-12-01",
                "[\"goal-alpha\", \"route-7\"]",
                valid_body(),
            ),
        );

        let report = scan_board(&tb.root, &[]);
        assert_eq!(report.cards, 2);
        assert!(
            report
                .findings
                .iter()
                .any(|f| f.contains("duplicate card number") && f.contains(&format!("card-{dup_num}"))),
            "findings: {:?}",
            report.findings
        );
    }

    #[test]
    fn missing_order_and_non_english_zones() {
        let tb = TempBoard::new("zones");
        tb.write_card(
            false,
            900 + 6,
            "missing-kit",
            &make_card(
                "\"todo\"",
                "\"Kit\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                "## Task\nt\n## History\nh\n## Result\nr",
            ),
        );
        tb.write_card(
            false,
            900 + 7,
            "bad-order",
            &make_card(
                "\"todo\"",
                "\"Kit\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                "## Task\nt\n## History\nh\n## Kit\nk\n## Result\nr",
            ),
        );
        let ru_history = "\u{0418}\u{0441}\u{0442}\u{043e}\u{0440}\u{0438}\u{044f}";
        let ru_body = format!("## Task\nt\n## Kit\nk\n## {ru_history}\nh\n## Result\nr");
        tb.write_card(
            false,
            900 + 8,
            "non-english",
            &make_card(
                "\"todo\"",
                "\"Kit\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                &ru_body,
            ),
        );

        let report = scan_board(&tb.root, &[]);
        assert!(
            report.findings.iter().any(|f| f.contains("missing required zone '## Kit'")),
            "findings: {:?}",
            report.findings
        );
        assert!(
            report.findings.iter().any(|f| f.contains("zones out of order")),
            "findings: {:?}",
            report.findings
        );
        assert!(
            report
                .findings
                .iter()
                .any(|f| f.contains("non-English zone heading") && f.contains("expected '## History'")),
            "findings: {:?}",
            report.findings
        );
    }

    #[test]
    fn card_filter_limits_scope() {
        let tb = TempBoard::new("filter");
        let bad_num = 900 + 9;
        let ok_num = 900 + 10;
        tb.write_card(
            false,
            bad_num,
            "bad",
            &make_card(
                "\"bogus\"",
                "\"Run\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            false,
            ok_num,
            "ok",
            &make_card(
                "\"backlog\"",
                "null",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );

        let root_str = tb.root.to_str().unwrap();
        let ok_arg = ok_num.to_string();
        let bad_arg = format!("card-{bad_num}");

        let ok_report = scan_board(&tb.root, std::slice::from_ref(&ok_arg));
        assert_eq!(ok_report.cards, 1);
        assert!(ok_report.findings.is_empty());
        assert_eq!(run(&args(&["--root", root_str, "--card", &ok_arg, "--json"])), 0);

        let bad_report = scan_board(&tb.root, &[normalize_card_filter(&bad_arg).unwrap()]);
        assert_eq!(bad_report.cards, 1);
        assert_eq!(bad_report.findings.len(), 1);
        assert_eq!(run(&args(&["--root", root_str, "--card", &bad_arg])), 1);
    }

    #[test]
    fn core_queue_counted_not_flagged() {
        let tb = TempBoard::new("core-queue");
        tb.write_card(
            true,
            900 + 11,
            "queued-quoted",
            &make_card(
                "\"done\"",
                "\"Core\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            true,
            900 + 12,
            "queued-unquoted",
            &make_card(
                "\"done\"",
                "Core",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            true,
            900 + 13,
            "closed",
            &make_card(
                "\"done\"",
                "null",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            false,
            900 + 14,
            "live-core",
            &make_card(
                "\"review\"",
                "\"Core\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                valid_body(),
            ),
        );

        let report = scan_board(&tb.root, &[]);
        assert_eq!(report.cards, 4);
        assert_eq!(report.live, 1);
        assert_eq!(report.done, 3);
        assert_eq!(report.core_queue, 2);
        assert!(report.findings.is_empty(), "unexpected: {:?}", report.findings);
    }

    #[test]
    fn route_and_goal_label_checks() {
        let tb = TempBoard::new("labels");
        tb.write_checks_json("{\"goal-label\":\"2026-11-21\"}");
        tb.write_card(
            false,
            900 + 15,
            "legacy-no-goal",
            &make_card(
                "\"todo\"",
                "null",
                "2026-11-10",
                "[\"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            false,
            900 + 16,
            "modern-no-goal",
            &make_card(
                "\"todo\"",
                "null",
                "2026-12-01",
                "[\"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            false,
            900 + 17,
            "multi-route",
            &make_card(
                "\"todo\"",
                "null",
                "2026-12-01",
                "[\"goal-alpha\", \"route-2\", \"route-6\"]",
                valid_body(),
            ),
        );
        tb.write_card(
            false,
            900 + 18,
            "invalid-route",
            &make_card(
                "\"todo\"",
                "null",
                "2026-12-01",
                "[\"goal-alpha\", \"route-9\"]",
                valid_body(),
            ),
        );

        let report = scan_board(&tb.root, &[]);
        assert_eq!(report.findings.len(), 3, "findings: {:?}", report.findings);
        assert!(report.findings.iter().any(|f| f.contains("missing goal-* label")));
        assert!(report.findings.iter().any(|f| f.contains("multiple route labels")));
        assert!(report.findings.iter().any(|f| f.contains("invalid route label 'route-9'")));
    }

    #[test]
    fn fenced_code_blocks_ignored_for_zones() {
        let tb = TempBoard::new("fences");
        let body = "## Task\nt\n```markdown\n## Kit\nfake\n```\n## History\nh\n## Result\nr";
        tb.write_card(
            false,
            900 + 19,
            "fenced",
            &make_card(
                "\"todo\"",
                "\"Run\"",
                "2026-12-01",
                "[\"goal-alpha\", \"route-6\"]",
                body,
            ),
        );

        let report = scan_board(&tb.root, &[]);
        assert_eq!(report.findings.len(), 1, "findings: {:?}", report.findings);
        assert!(report.findings[0].contains("missing required zone '## Kit'"));
    }

    #[test]
    fn missing_board_dir_and_bad_cli_args() {
        let seq = TEMP_SEQ.fetch_add(1, Ordering::Relaxed);
        let missing = std::env::temp_dir().join(format!("forma-board-missing-{seq}"));
        let report = scan_board(&missing, &[]);
        assert_eq!(report.cards, 0);
        assert!(report.findings.is_empty());

        assert_eq!(run(&args(&["--unknown"])), 2);
        assert_eq!(run(&args(&["--root"])), 2);
        assert_eq!(run(&args(&["--card"])), 2);
        assert_eq!(run(&args(&["--card", "abc"])), 2);
    }
}
