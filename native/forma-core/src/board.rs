// Parallel read-only board invariant scanner for forma-core.
// Pure ASCII, standard library only plus crate::json.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Instant;

use crate::guard;
use crate::json::Json;

const ALLOWED_STATUSES: [&str; 5] = ["backlog", "todo", "in-progress", "review", "done"];
const ZONE_NAMES: [&str; 4] = ["Task", "Kit", "History", "Result"];
const ALLOWED_LANE_CLASSES: [&str; 3] = ["production", "gateway", "workshop"];
// Known non-English zone heading aliases (pure ASCII via Unicode escapes).
const LOCALIZED_ZONE_ALIASES: [&str; 4] = [
    "\u{0417}\u{0430}\u{0434}\u{0430}\u{0447}\u{0430}",
    "\u{0421}\u{043d}\u{0430}\u{0440}\u{044f}\u{0436}\u{0435}\u{043d}\u{0438}\u{0435}",
    "\u{0418}\u{0441}\u{0442}\u{043e}\u{0440}\u{0438}\u{044f}",
    "\u{0420}\u{0435}\u{0437}\u{0443}\u{043b}\u{044c}\u{0442}\u{0430}\u{0442}",
];

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BoardSpec {
    pub number: u32,
    pub code: String,
    pub owner: String,
    pub lane_class: String,
    pub stage_chain: Vec<String>,
    pub side_helpers: Vec<String>,
    pub approval_mode: String,
    pub exit_gate: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BoardsContract {
    pub contract_version: String,
    pub stage_model: String,
    pub boards: Vec<BoardSpec>,
}

fn json_str_field(obj: &BTreeMap<String, Json>, key: &str) -> String {
    obj.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .unwrap_or_default()
}

fn json_str_list(obj: &BTreeMap<String, Json>, key: &str) -> Vec<String> {
    obj.get(key)
        .and_then(|v| v.as_arr())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| item.as_str().map(|s| s.trim().to_string()))
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default()
}

pub fn parse_boards_contract(raw: &str) -> Result<BoardsContract, String> {
    let parsed = crate::json::parse(raw).map_err(|e| format!("boards.json parse error: {e}"))?;
    let Some(root_obj) = parsed.as_obj() else {
        return Err("boards.json root must be a JSON object".to_string());
    };
    let contract_version = json_str_field(root_obj, "contract_version");
    let stage_model = json_str_field(root_obj, "stage_model");
    let boards_arr = root_obj
        .get("boards")
        .and_then(|v| v.as_arr())
        .ok_or_else(|| "boards.json missing 'boards' array".to_string())?;

    let mut boards = Vec::with_capacity(boards_arr.len());
    for (idx, item) in boards_arr.iter().enumerate() {
        let Some(obj) = item.as_obj() else {
            return Err(format!("boards.json boards[{idx}] must be an object"));
        };
        let number = obj
            .get("number")
            .or_else(|| obj.get("epic_number"))
            .and_then(|v| v.as_f64())
            .filter(|n| n.is_finite() && *n >= 1.0)
            .map(|n| n as u32)
            .unwrap_or((idx + 1) as u32);
        let code = json_str_field(obj, "code").to_ascii_lowercase();
        let owner = json_str_field(obj, "owner");
        let lane_class = json_str_field(obj, "lane_class").to_ascii_lowercase();
        let stage_chain = json_str_list(obj, "stage_chain");
        let side_helpers = json_str_list(obj, "side_helpers");
        let approval_mode = json_str_field(obj, "approval_mode");
        let exit_gate = json_str_field(obj, "exit_gate");
        boards.push(BoardSpec {
            number,
            code,
            owner,
            lane_class,
            stage_chain,
            side_helpers,
            approval_mode,
            exit_gate,
        });
    }

    Ok(BoardsContract {
        contract_version,
        stage_model,
        boards,
    })
}

pub fn load_boards_contract(root: &Path) -> Option<Result<BoardsContract, String>> {
    let path = root.join(".forma").join("board").join("boards.json");
    if !path.is_file() {
        return None;
    }
    match fs::read_to_string(&path) {
        Ok(raw) => Some(parse_boards_contract(&raw)),
        Err(err) => Some(Err(format!("failed to read boards.json: {err}"))),
    }
}

pub fn validate_boards_contract(contract: &BoardsContract) -> Vec<String> {
    let mut findings = Vec::new();
    let is_v2 = contract.contract_version.starts_with("2.")
        || contract.stage_model.eq_ignore_ascii_case("stage:executor");
    if !is_v2 {
        return findings;
    }

    if contract.boards.len() != 10 {
        findings.push(format!(
            "boards.json v2: expected 10 epics, got {}",
            contract.boards.len()
        ));
    }

    let mut seen_numbers: HashSet<u32> = HashSet::new();
    for b in &contract.boards {
        if !seen_numbers.insert(b.number) {
            findings.push(format!("boards.json v2: duplicate epic number {}", b.number));
        }
        if b.code.is_empty() || b.owner.is_empty() {
            findings.push(format!(
                "boards.json v2: epic {} missing code or owner",
                b.number
            ));
        }
        if !b.lane_class.is_empty() && !ALLOWED_LANE_CLASSES.contains(&b.lane_class.as_str()) {
            findings.push(format!(
                "boards.json v2: epic {} invalid lane_class '{}'",
                b.number, b.lane_class
            ));
        }
        if b.stage_chain.is_empty() {
            findings.push(format!(
                "boards.json v2: epic {} ({}) missing stage_chain",
                b.number, b.code
            ));
        }
        for slot in &b.stage_chain {
            if !slot.contains(':') {
                findings.push(format!(
                    "boards.json v2: epic {} ({}) stage_chain slot '{}' missing stage:executor colon",
                    b.number, b.code, slot
                ));
            }
        }
        for helper in &b.side_helpers {
            if !guard::is_allowed_helper(helper) {
                findings.push(format!(
                    "boards.json v2: epic {} ({}) side_helper '{}' is outside 5-helper allowlist",
                    b.number, b.code, helper
                ));
            }
        }
        if b.number == 5 {
            for slot in &b.stage_chain {
                if let Err(err) = guard::validate_epic5_slot(slot) {
                    findings.push(format!("boards.json v2: epic 5 ({}) {err}", b.code));
                }
            }
        }
        if b.number == 3 || b.number == 8 {
            if b.lane_class != "gateway" {
                findings.push(format!(
                    "boards.json v2: epic {} ({}) expected lane_class 'gateway', got '{}'",
                    b.number, b.code, b.lane_class
                ));
            }
            if b.approval_mode != "gateway_no_human" {
                findings.push(format!(
                    "boards.json v2: epic {} ({}) expected approval_mode 'gateway_no_human', got '{}'",
                    b.number, b.code, b.approval_mode
                ));
            }
        }
    }

    for n in 1..=10u32 {
        if !seen_numbers.contains(&n) {
            findings.push(format!("boards.json v2: missing epic {n}"));
        }
    }

    findings
}

pub fn match_board_epic<'a>(epic: &str, boards: &'a [BoardSpec]) -> Option<&'a BoardSpec> {
    let trimmed = epic.trim();
    if trimmed.is_empty() {
        return None;
    }
    let digits_len = trimmed
        .bytes()
        .take_while(|b| b.is_ascii_digit())
        .count();
    if digits_len > 0 && trimmed.as_bytes().get(digits_len) == Some(&b'.') {
        if let Ok(num) = trimmed[..digits_len].parse::<u32>() {
            if let Some(found) = boards.iter().find(|b| b.number == num) {
                return Some(found);
            }
        }
    }
    let lower = trimmed.to_ascii_lowercase();
    boards
        .iter()
        .find(|b| !b.code.is_empty() && lower.contains(&b.code))
}

struct Config {
    root: PathBuf,
    card_filters: Vec<String>,
    json_out: bool,
    include_tally: bool,
    show_help: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct RoleDelta {
    kind: String,
    role: String,
}

#[derive(Clone, Debug)]
struct ServiceUnit {
    service: String,
    unit: String,
    amount: i64,
}

#[derive(Clone, Debug)]
struct ParsedAttempt {
    node: String,
    engine: Option<String>,
    tokens: Option<i64>,
    tokens_unknown: bool,
    cache_read: Option<i64>,
    cache_unknown: bool,
    seconds: Option<i64>,
    seconds_unknown: bool,
    turns: Option<i64>,
    call_id_unknown: bool,
    dedup_key: Option<String>,
    usd: Option<f64>,
    ext_units: Vec<ServiceUnit>,
}

#[derive(Clone, Debug)]
struct UnparsedLine {
    file: String,
    line_no: usize,
    line: String,
}

#[derive(Clone, Debug)]
struct CardTallyData {
    filename: String,
    attempts: Vec<ParsedAttempt>,
    unparsed: Vec<UnparsedLine>,
    roles: Vec<RoleDelta>,
}

#[derive(Default)]
struct EconomyAcc {
    attempts: usize,
    tokens: i64,
    tokens_unknown: usize,
    seconds: i64,
    with_seconds: usize,
    seconds_unknown: usize,
    turns: i64,
    with_turns: usize,
    cache_read: i64,
    with_cache_read: usize,
    cache_unknown: usize,
    tokens_with_cache_read: i64,
    work: i64,
    id_unknown: usize,
    usd: f64,
    services: BTreeMap<String, i64>,
    files: HashSet<String>,
}

impl EconomyAcc {
    fn add(&mut self, rec: &ParsedAttempt, filename: &str) {
        self.attempts += 1;
        let mut tokens = rec.tokens;
        if let (Some(t), Some(c)) = (tokens, rec.cache_read) {
            if c > t {
                tokens = Some(t + c);
            }
        }
        if let Some(t) = tokens {
            self.tokens += t;
        } else if rec.tokens_unknown {
            self.tokens_unknown += 1;
        }
        if let Some(s) = rec.seconds {
            self.seconds += s;
            self.with_seconds += 1;
        } else if rec.seconds_unknown {
            self.seconds_unknown += 1;
        }
        if let Some(tr) = rec.turns {
            self.turns += tr;
            self.with_turns += 1;
        }
        if let Some(c) = rec.cache_read {
            self.cache_read += c;
            self.with_cache_read += 1;
            if let Some(t) = tokens {
                self.work += (t - c).max(0);
                self.tokens_with_cache_read += t;
            }
        } else if rec.cache_unknown {
            self.cache_unknown += 1;
        }
        if rec.call_id_unknown {
            self.id_unknown += 1;
        }
        if let Some(u) = rec.usd {
            self.usd += u;
        }
        for su in &rec.ext_units {
            let key = format!("{} ({})", su.service, su.unit);
            *self.services.entry(key).or_insert(0) += su.amount;
        }
        self.files.insert(filename.to_string());
    }
}

fn round6(v: f64) -> f64 {
    (v * 1_000_000.0).round() / 1_000_000.0
}

#[derive(Default)]
pub struct TallyReport {
    pub files_processed: usize,
    pub cards_with_attempt: usize,
    by_node: BTreeMap<String, EconomyAcc>,
    by_engine: BTreeMap<String, EconomyAcc>,
    pub roles_created: usize,
    pub roles_extended: usize,
    roles_by_card: BTreeMap<String, Vec<RoleDelta>>,
    pub total_attempts: usize,
    pub total_tokens: i64,
    pub total_tokens_unknown: usize,
    pub total_seconds: i64,
    pub total_seconds_unknown: usize,
    pub total_turns: i64,
    pub total_usd: f64,
    pub total_cache_read: i64,
    total_services: BTreeMap<String, i64>,
    unparsed: Vec<UnparsedLine>,
}

impl TallyReport {
    fn from_cards(cards: Vec<CardTallyData>) -> Self {
        let mut rep = TallyReport::default();
        let mut seen_ids: HashSet<String> = HashSet::new();
        let mut files_with_attempt: HashSet<String> = HashSet::new();
        let mut total_usd_raw = 0.0f64;

        for card in cards {
            rep.files_processed += 1;
            let name = card.filename;

            for u in card.unparsed {
                rep.unparsed.push(u);
            }
            for rec in card.attempts {
                if let Some(ref key) = rec.dedup_key {
                    if !seen_ids.insert(key.clone()) {
                        files_with_attempt.insert(name.clone());
                        continue;
                    }
                }
                let node_acc = rep.by_node.entry(rec.node.clone()).or_default();
                node_acc.add(&rec, &name);
                let ek = rec.engine.clone().unwrap_or_else(|| "untagged".to_string());
                let eng_acc = rep.by_engine.entry(ek).or_default();
                eng_acc.add(&rec, &name);
                files_with_attempt.insert(name.clone());
            }
            if !card.roles.is_empty() {
                for r in &card.roles {
                    if r.kind == "created" {
                        rep.roles_created += 1;
                    } else if r.kind == "extended" {
                        rep.roles_extended += 1;
                    }
                }
                rep.roles_by_card.insert(name, card.roles);
            }
        }

        rep.cards_with_attempt = files_with_attempt.len();
        for acc in rep.by_node.values() {
            rep.total_attempts += acc.attempts;
            rep.total_tokens += acc.tokens;
            rep.total_tokens_unknown += acc.tokens_unknown;
            rep.total_seconds += acc.seconds;
            rep.total_seconds_unknown += acc.seconds_unknown;
            rep.total_turns += acc.turns;
            rep.total_cache_read += acc.cache_read;
            total_usd_raw += acc.usd;
            for (k, v) in &acc.services {
                *rep.total_services.entry(k.clone()).or_insert(0) += *v;
            }
        }
        rep.total_usd = round6(total_usd_raw);
        rep
    }

    pub fn to_json(&self) -> Json {
        let mut by_node_obj = BTreeMap::new();
        for (node, v) in &self.by_node {
            let mut m = BTreeMap::new();
            m.insert("attempts".to_string(), Json::Num(v.attempts as f64));
            m.insert("tokens".to_string(), Json::Num(v.tokens as f64));
            m.insert("tokensUnknown".to_string(), Json::Num(v.tokens_unknown as f64));
            m.insert("secondsUnknown".to_string(), Json::Num(v.seconds_unknown as f64));
            m.insert("seconds".to_string(), Json::Num(v.seconds as f64));
            m.insert("withSeconds".to_string(), Json::Num(v.with_seconds as f64));
            m.insert("turns".to_string(), Json::Num(v.turns as f64));
            m.insert("withTurns".to_string(), Json::Num(v.with_turns as f64));
            m.insert("cacheRead".to_string(), Json::Num(v.cache_read as f64));
            m.insert("work".to_string(), Json::Num(v.work as f64));
            m.insert("withCacheRead".to_string(), Json::Num(v.with_cache_read as f64));
            m.insert(
                "tokensWithCacheRead".to_string(),
                Json::Num(v.tokens_with_cache_read as f64),
            );
            m.insert("cacheUnknown".to_string(), Json::Num(v.cache_unknown as f64));
            m.insert("idUnknown".to_string(), Json::Num(v.id_unknown as f64));
            m.insert("usd".to_string(), Json::Num(round6(v.usd)));
            m.insert("files".to_string(), Json::Num(v.files.len() as f64));
            by_node_obj.insert(node.clone(), Json::Obj(m));
        }

        let mut by_engine_obj = BTreeMap::new();
        for (eng, v) in &self.by_engine {
            let mut unk = BTreeMap::new();
            unk.insert("tokens".to_string(), Json::Num(v.tokens_unknown as f64));
            unk.insert("cache_read".to_string(), Json::Num(v.cache_unknown as f64));
            unk.insert("duration_s".to_string(), Json::Num(v.seconds_unknown as f64));
            unk.insert("call_id".to_string(), Json::Num(v.id_unknown as f64));
            let mut m = BTreeMap::new();
            m.insert("attempts".to_string(), Json::Num(v.attempts as f64));
            m.insert("tokens".to_string(), Json::Num(v.tokens as f64));
            m.insert("cacheRead".to_string(), Json::Num(v.cache_read as f64));
            m.insert("withCacheRead".to_string(), Json::Num(v.with_cache_read as f64));
            m.insert("seconds".to_string(), Json::Num(v.seconds as f64));
            m.insert("withSeconds".to_string(), Json::Num(v.with_seconds as f64));
            m.insert("usd".to_string(), Json::Num(round6(v.usd)));
            m.insert("cards".to_string(), Json::Num(v.files.len() as f64));
            m.insert("unknown".to_string(), Json::Obj(unk));
            by_engine_obj.insert(eng.clone(), Json::Obj(m));
        }

        let mut roles_by_card_obj = BTreeMap::new();
        for (file, list) in &self.roles_by_card {
            let arr = list
                .iter()
                .map(|r| {
                    let mut rm = BTreeMap::new();
                    rm.insert("kind".to_string(), Json::Str(r.kind.clone()));
                    rm.insert("role".to_string(), Json::Str(r.role.clone()));
                    Json::Obj(rm)
                })
                .collect();
            roles_by_card_obj.insert(file.clone(), Json::Arr(arr));
        }

        let mut services_obj = BTreeMap::new();
        for (k, v) in &self.total_services {
            services_obj.insert(k.clone(), Json::Num(*v as f64));
        }
        let mut total_obj = BTreeMap::new();
        total_obj.insert("attempts".to_string(), Json::Num(self.total_attempts as f64));
        total_obj.insert("tokens".to_string(), Json::Num(self.total_tokens as f64));
        total_obj.insert(
            "tokensUnknown".to_string(),
            Json::Num(self.total_tokens_unknown as f64),
        );
        total_obj.insert("seconds".to_string(), Json::Num(self.total_seconds as f64));
        total_obj.insert(
            "secondsUnknown".to_string(),
            Json::Num(self.total_seconds_unknown as f64),
        );
        total_obj.insert("turns".to_string(), Json::Num(self.total_turns as f64));
        total_obj.insert("usd".to_string(), Json::Num(self.total_usd));
        total_obj.insert("services".to_string(), Json::Obj(services_obj));

        let unparsed_arr = self
            .unparsed
            .iter()
            .map(|u| {
                let mut um = BTreeMap::new();
                um.insert("file".to_string(), Json::Str(u.file.clone()));
                um.insert("lineNo".to_string(), Json::Num(u.line_no as f64));
                um.insert("line".to_string(), Json::Str(u.line.clone()));
                Json::Obj(um)
            })
            .collect();

        let mut root = BTreeMap::new();
        root.insert(
            "filesProcessed".to_string(),
            Json::Num(self.files_processed as f64),
        );
        root.insert(
            "cardsWithAttempt".to_string(),
            Json::Num(self.cards_with_attempt as f64),
        );
        root.insert("byNode".to_string(), Json::Obj(by_node_obj));
        root.insert("byEngine".to_string(), Json::Obj(by_engine_obj));
        root.insert(
            "rolesCreated".to_string(),
            Json::Num(self.roles_created as f64),
        );
        root.insert(
            "rolesExtended".to_string(),
            Json::Num(self.roles_extended as f64),
        );
        root.insert("rolesByCard".to_string(), Json::Obj(roles_by_card_obj));
        root.insert("total".to_string(), Json::Obj(total_obj));
        root.insert("unparsed".to_string(), Json::Arr(unparsed_arr));
        Json::Obj(root)
    }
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
    tally_cards: Vec<CardTallyData>,
}

impl WorkerStats {
    fn new() -> Self {
        Self {
            live: 0,
            done: 0,
            core_queue: 0,
            findings: Vec::new(),
            tally_cards: Vec::new(),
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
    pub tally: Option<TallyReport>,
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
        if let Some(ref t) = self.tally {
            map.insert("tally".to_string(), t.to_json());
        }
        Json::Obj(map)
    }
}

pub fn run(args: &[String]) -> i32 {
    let cfg = match parse_args(args) {
        Ok(c) => c,
        Err(msg) => {
            eprintln!("forma-core board: {msg}");
            eprintln!("Usage: forma-core board [--root <dir>] [--card <NNN>] [--tally] [--json]");
            return 2;
        }
    };
    if cfg.show_help {
        println!("Usage: forma-core board [--root <dir>] [--card <NNN>] [--tally] [--json]");
        return 0;
    }

    let report = scan_board_with_options(&cfg.root, &cfg.card_filters, cfg.include_tally);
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
        if let Some(ref t) = report.tally {
            println!(
                "tally: {} file(s), {} with attempt, {} attempt(s), {} tokens, {} cache-read, {} s, {} unknown",
                t.files_processed,
                t.cards_with_attempt,
                t.total_attempts,
                t.total_tokens,
                t.total_cache_read,
                t.total_seconds,
                t.total_tokens_unknown
            );
        }
    }

    if report.findings.is_empty() {
        0
    } else {
        1
    }
}

pub fn scan_board(root: &Path, card_filters: &[String]) -> BoardReport {
    scan_board_with_options(root, card_filters, false)
}

pub fn scan_board_with_options(
    root: &Path,
    card_filters: &[String],
    include_tally: bool,
) -> BoardReport {
    let start = Instant::now();
    let board_dir = root.join(".devtool").join("features");
    let entries = discover_cards(&board_dir, card_filters);
    let goal_since = read_goal_since(root);
    let skip_demo = card_filters.is_empty();

    let mut findings = check_duplicates(&entries);
    if card_filters.is_empty() {
        if let Some(contract_res) = load_boards_contract(root) {
            match contract_res {
                Ok(contract) => findings.extend(validate_boards_contract(&contract)),
                Err(err) => findings.push(err),
            }
        }
    }
    let mut live = 0usize;
    let mut done = 0usize;
    let mut core_queue = 0usize;
    let mut all_tally_cards: Vec<CardTallyData> = Vec::new();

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
                check_card(entry, since_ref, include_tally, skip_demo, &mut stats);
            }
            live = stats.live;
            done = stats.done;
            core_queue = stats.core_queue;
            findings.extend(stats.findings);
            all_tally_cards = stats.tally_cards;
        } else {
            let chunk_size = entries.len().div_ceil(thread_count);
            let results: Vec<WorkerStats> = thread::scope(|scope| {
                let mut handles = Vec::with_capacity(thread_count);
                for chunk in entries.chunks(chunk_size) {
                    handles.push(scope.spawn(move || {
                        let mut stats = WorkerStats::new();
                        for entry in chunk {
                            check_card(entry, since_ref, include_tally, skip_demo, &mut stats);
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
                if include_tally {
                    all_tally_cards.extend(stats.tally_cards);
                }
            }
        }
    }

    let tally = if include_tally {
        Some(TallyReport::from_cards(all_tally_cards))
    } else {
        None
    };
    let elapsed_ms = ((start.elapsed().as_nanos() as f64) / 10_000.0).round() / 100.0;
    BoardReport {
        cards: live + done,
        live,
        done,
        core_queue,
        elapsed_ms,
        findings,
        tally,
    }
}

fn parse_args(args: &[String]) -> Result<Config, String> {
    let mut root = PathBuf::from(".");
    let mut card_filters = Vec::new();
    let mut json_out = false;
    let mut include_tally = false;
    let mut show_help = false;

    let mut i = 0usize;
    while i < args.len() {
        let arg = args[i].as_str();
        match arg {
            "--json" => json_out = true,
            "--tally" => include_tally = true,
            "-h" | "--help" => {
                show_help = true;
                return Ok(Config {
                    root,
                    card_filters,
                    json_out,
                    include_tally,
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
        include_tally,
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

fn is_iso_date_bytes(b: &[u8]) -> bool {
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

fn is_iso_date(s: &str) -> bool {
    is_iso_date_bytes(s.as_bytes())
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

fn check_card(
    entry: &CardEntry,
    goal_since: Option<&str>,
    include_tally: bool,
    skip_demo: bool,
    stats: &mut WorkerStats,
) {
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

    if include_tally && !(skip_demo && is_demo_card(text)) {
        stats.tally_cards.push(extract_card_tally(&entry.filename, text));
    }
}

// ---- Tally spend-line parsing (parity with dashboard/tally.cjs + spend-line.cjs) --------------

fn is_demo_card(text: &str) -> bool {
    for line in text.lines() {
        if let Some(rest) = line.strip_prefix("labels:") {
            let t = rest.trim_start();
            if let Some(after_open) = t.strip_prefix('[') {
                if let Some(end) = after_open.find(']') {
                    let inner = &after_open[..end];
                    if inner.contains("\"demo\"") || inner.contains("'demo'") {
                        return true;
                    }
                }
            }
        }
    }
    false
}

fn is_digit_group_sep(ch: char) -> bool {
    ch == ' ' || ch == '\u{00a0}' || ch == '\u{202f}'
}

fn parse_grouped_int(s: &str) -> Option<i64> {
    let mut digits = String::with_capacity(s.len());
    for ch in s.chars() {
        if ch.is_ascii_digit() {
            digits.push(ch);
        } else if is_digit_group_sep(ch) {
            continue;
        } else {
            return None;
        }
    }
    if digits.is_empty() {
        None
    } else {
        digits.parse::<i64>().ok()
    }
}

fn is_ru_letter(ch: char) -> bool {
    ('\u{0430}'..='\u{044f}').contains(&ch) || ch == '\u{0451}'
}

fn is_service_letter(ch: char) -> bool {
    ch.is_ascii_alphabetic()
        || ('\u{0410}'..='\u{044f}').contains(&ch)
        || ch == '\u{0401}'
        || ch == '\u{0451}'
}

fn replace_all_str(s: &str, needle: &str, repl: &str) -> String {
    s.replace(needle, repl)
}

fn to_english(raw: &str) -> String {
    let (head, rest) = match raw.find('\u{2014}') {
        Some(idx) => (&raw[..idx], &raw[idx..]),
        None => (raw, ""),
    };
    if head.is_ascii() {
        return raw.to_string();
    }

    // Legacy Russian wordings via pure ASCII Unicode escapes.
    let ru_attempt = "\u{0437}\u{0430}\u{0445}\u{043e}\u{0434},";
    let ru_token = "\u{0442}\u{043e}\u{043a}\u{0435}\u{043d}";
    let ru_cache_unknown = "\u{043a}\u{044d}\u{0448}-\u{0447}\u{0442}\u{0435}\u{043d}\u{0438}\u{0435} \u{043d}\u{0435}\u{0438}\u{0437}\u{0432}\u{0435}\u{0441}\u{0442}\u{043d}\u{043e}";
    let ru_cache = "\u{043a}\u{044d}\u{0448}";
    let ru_id_unknown = "id \u{043d}\u{0435}\u{0438}\u{0437}\u{0432}\u{0435}\u{0441}\u{0442}\u{0435}\u{043d}";

    let mut out = String::with_capacity(head.len() + 16);
    // 1. YYYY-MM-DD: <ru_attempt> -> YYYY-MM-DD: attempt,
    let mut s = head.to_string();
    let mut rebuilt = String::with_capacity(s.len());
    let bytes = s.as_bytes();
    let mut pos = 0usize;
    while pos < bytes.len() {
        if pos + 11 <= bytes.len() && is_iso_date_bytes(&bytes[pos..pos + 10]) && bytes[pos + 10] == b':' {
            rebuilt.push_str(&s[pos..pos + 11]);
            pos += 11;
            let ws_start = pos;
            while pos < s.len() {
                let ch = s[pos..].chars().next().unwrap();
                if ch.is_whitespace() {
                    pos += ch.len_utf8();
                } else {
                    break;
                }
            }
            if s[pos..].starts_with(ru_attempt) {
                rebuilt.push_str(&s[ws_start..pos]);
                rebuilt.push_str("attempt,");
                pos += ru_attempt.len();
                continue;
            }
            rebuilt.push_str(&s[ws_start..pos]);
            continue;
        }
        let ch = s[pos..].chars().next().unwrap();
        rebuilt.push(ch);
        pos += ch.len_utf8();
    }
    s = rebuilt;

    // 2. attempt, <digits> <ru_token>* -> attempt, <digits> tokens
    if let Some(att_idx) = s.find("attempt,") {
        let after_att = att_idx + "attempt,".len();
        let mut p = after_att;
        while p < s.len() {
            let ch = s[p..].chars().next().unwrap();
            if ch.is_whitespace() {
                p += ch.len_utf8();
            } else {
                break;
            }
        }
        let d_start = p;
        let mut d_end = p;
        if p < s.len() && s.as_bytes()[p].is_ascii_digit() {
            while d_end < s.len() {
                let ch = s[d_end..].chars().next().unwrap();
                if ch.is_ascii_digit() || is_digit_group_sep(ch) {
                    d_end += ch.len_utf8();
                } else {
                    break;
                }
            }
            // Trim trailing spaces before checking ru_token
            let mut core_end = d_end;
            while core_end > d_start {
                let prev = s[..core_end].chars().next_back().unwrap();
                if is_digit_group_sep(prev) {
                    core_end -= prev.len_utf8();
                } else {
                    break;
                }
            }
            let mut ws_end = core_end;
            while ws_end < s.len() {
                let ch = s[ws_end..].chars().next().unwrap();
                if ch.is_whitespace() {
                    ws_end += ch.len_utf8();
                } else {
                    break;
                }
            }
            if s[ws_end..].starts_with(ru_token) {
                let mut tok_end = ws_end + ru_token.len();
                while tok_end < s.len() {
                    let ch = s[tok_end..].chars().next().unwrap();
                    if is_ru_letter(ch) {
                        tok_end += ch.len_utf8();
                    } else {
                        break;
                    }
                }
                let mut tmp = String::with_capacity(s.len());
                tmp.push_str(&s[..core_end]);
                tmp.push_str(" tokens");
                tmp.push_str(&s[tok_end..]);
                s = tmp;
            }
        }
    }

    // 3-4. ( tokens unknown ) / ( time unknown )
    s = replace_paren_phrase(&s, "tokens unknown", "unknown tokens");
    s = replace_paren_phrase(&s, "time unknown", "unknown s");
    // 5. ( <ru_cache_unknown> ) -> (cache-read unknown)
    s = replace_paren_phrase(&s, ru_cache_unknown, "(cache-read unknown)");
    // 6. <digit>\s*<ru_cache>[^)]*) -> <digit> cache-read)
    {
        let mut tmp = String::with_capacity(s.len());
        let mut p = 0usize;
        while p < s.len() {
            let ch = s[p..].chars().next().unwrap();
            if ch.is_ascii_digit() {
                tmp.push(ch);
                p += 1;
                let ws_start = p;
                while p < s.len() {
                    let w = s[p..].chars().next().unwrap();
                    if w.is_whitespace() {
                        p += w.len_utf8();
                    } else {
                        break;
                    }
                }
                if s[p..].starts_with(ru_cache) {
                    if let Some(close_rel) = s[p..].find(')') {
                        tmp.push_str(" cache-read)");
                        p += close_rel + 1;
                        continue;
                    }
                }
                tmp.push_str(&s[ws_start..p]);
                continue;
            }
            tmp.push(ch);
            p += ch.len_utf8();
        }
        s = tmp;
    }
    // 7. id unknown
    s = replace_all_str(&s, ru_id_unknown, "id unknown");
    // 8. (,\s*\d+)\s*\u{0441}(?![ru_letter]) -> $1 s
    {
        let ru_sec = '\u{0441}';
        let mut tmp = String::with_capacity(s.len());
        let mut p = 0usize;
        while p < s.len() {
            let ch = s[p..].chars().next().unwrap();
            if ch == ',' {
                tmp.push(',');
                p += 1;
                let ws1 = p;
                while p < s.len() {
                    let w = s[p..].chars().next().unwrap();
                    if w.is_whitespace() {
                        p += w.len_utf8();
                    } else {
                        break;
                    }
                }
                let d_start = p;
                while p < s.len() && s.as_bytes()[p].is_ascii_digit() {
                    p += 1;
                }
                if p > d_start {
                    let d_end = p;
                    let mut ws2_end = p;
                    while ws2_end < s.len() {
                        let w = s[ws2_end..].chars().next().unwrap();
                        if w.is_whitespace() {
                            ws2_end += w.len_utf8();
                        } else {
                            break;
                        }
                    }
                    if let Some(sec_ch) = s[ws2_end..].chars().next() {
                        if sec_ch == ru_sec {
                            let after_sec = ws2_end + sec_ch.len_utf8();
                            let next_is_ru = s[after_sec..]
                                .chars()
                                .next()
                                .map(is_ru_letter)
                                .unwrap_or(false);
                            if !next_is_ru {
                                tmp.push_str(&s[ws1..d_end]);
                                tmp.push_str(" s");
                                p = after_sec;
                                continue;
                            }
                        }
                    }
                    tmp.push_str(&s[ws1..d_end]);
                    continue;
                }
                tmp.push_str(&s[ws1..p]);
                continue;
            }
            tmp.push(ch);
            p += ch.len_utf8();
        }
        out.push_str(&tmp);
    }
    out.push_str(rest);
    out
}

fn replace_paren_phrase(s: &str, inner_target: &str, replacement: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut p = 0usize;
    while p < s.len() {
        if let Some(open_rel) = s[p..].find('(') {
            let open = p + open_rel;
            if let Some(close_rel) = s[open + 1..].find(')') {
                let close = open + 1 + close_rel;
                if s[open + 1..close].trim() == inner_target {
                    out.push_str(&s[p..open]);
                    out.push_str(replacement);
                    p = close + 1;
                    continue;
                }
            }
            out.push_str(&s[p..=open]);
            p = open + 1;
        } else {
            out.push_str(&s[p..]);
            break;
        }
    }
    out
}

fn skip_ws(s: &str, mut p: usize) -> usize {
    while p < s.len() {
        let ch = s[p..].chars().next().unwrap();
        if ch.is_whitespace() {
            p += ch.len_utf8();
        } else {
            break;
        }
    }
    p
}

fn consume_ci(s: &str, p: usize, kw: &str) -> Option<usize> {
    let sb = s.as_bytes();
    let kb = kw.as_bytes();
    if p + kb.len() <= sb.len() && sb[p..p + kb.len()].eq_ignore_ascii_case(kb) {
        Some(p + kb.len())
    } else {
        None
    }
}

fn next_is_ascii_alpha(s: &str, p: usize) -> bool {
    s[p..]
        .chars()
        .next()
        .map(|c| c.is_ascii_alphabetic())
        .unwrap_or(false)
}

fn consume_grouped_digits_before_kw(s: &str, start: usize, kw: &str) -> Option<(usize, usize)> {
    let first = s[start..].chars().next()?;
    if !first.is_ascii_digit() {
        return None;
    }
    let mut p = start;
    while p < s.len() {
        let ch = s[p..].chars().next().unwrap();
        if ch.is_ascii_digit() || is_digit_group_sep(ch) {
            // Look ahead lazily: if we already end at a valid keyword, stop (matches JS *? quantifier).
            if ch.is_whitespace() {
                let mut trimmed_end = p;
                while trimmed_end > start {
                    let prev = s[..trimmed_end].chars().next_back().unwrap();
                    if is_digit_group_sep(prev) {
                        trimmed_end -= prev.len_utf8();
                    } else {
                        break;
                    }
                }
                let kw_pos = skip_ws(s, p);
                if let Some(after_kw) = consume_ci(s, kw_pos, kw) {
                    if !next_is_ascii_alpha(s, after_kw) {
                        return Some((trimmed_end, after_kw));
                    }
                }
            }
            p += ch.len_utf8();
        } else {
            break;
        }
    }
    let mut trimmed_end = p;
    while trimmed_end > start {
        let prev = s[..trimmed_end].chars().next_back().unwrap();
        if is_digit_group_sep(prev) {
            trimmed_end -= prev.len_utf8();
        } else {
            break;
        }
    }
    let kw_pos = skip_ws(s, trimmed_end);
    let after_kw = consume_ci(s, kw_pos, kw)?;
    if next_is_ascii_alpha(s, after_kw) {
        return None;
    }
    Some((trimmed_end, after_kw))
}

fn consume_grouped_digits_and_tokens(s: &str, start: usize) -> Option<(&str, usize)> {
    let first = s[start..].chars().next()?;
    if !first.is_ascii_digit() {
        return None;
    }
    let mut p = start;
    while p < s.len() {
        let ch = s[p..].chars().next().unwrap();
        if ch.is_ascii_digit() || is_digit_group_sep(ch) {
            if is_digit_group_sep(ch) || p > start {
                let kw_pos = skip_ws(s, p);
                if let Some(after_tok) = consume_ci(s, kw_pos, "tokens").or_else(|| consume_ci(s, kw_pos, "token")) {
                    if !next_is_ascii_alpha(s, after_tok) {
                        return Some((&s[start..p], after_tok));
                    }
                }
            }
            p += ch.len_utf8();
        } else {
            break;
        }
    }
    let kw_pos = skip_ws(s, p);
    let after_tok = consume_ci(s, kw_pos, "tokens").or_else(|| consume_ci(s, kw_pos, "token"))?;
    if next_is_ascii_alpha(s, after_tok) {
        return None;
    }
    Some((&s[start..p], after_tok))
}

fn extract_engine_tag(line: &str) -> Option<String> {
    let dash = line.find('\u{2014}')?;
    let after = skip_ws(line, dash + '\u{2014}'.len_utf8());
    let rest = &line[after..];
    let bytes = rest.as_bytes();
    if bytes.is_empty() || !bytes[0].is_ascii_lowercase() {
        return None;
    }
    let mut end = 1usize;
    while end < bytes.len()
        && (bytes[end].is_ascii_lowercase() || bytes[end].is_ascii_digit() || bytes[end] == b'-')
    {
        end += 1;
    }
    if end < bytes.len() && bytes[end] == b':' {
        Some(rest[..end].to_string())
    } else {
        None
    }
}

fn extract_service_units(tail: &str) -> Vec<ServiceUnit> {
    let mut out = Vec::new();
    let mut p = 0usize;
    while p < tail.len() {
        let ch = tail[p..].chars().next().unwrap();
        if !ch.is_ascii_digit() {
            p += ch.len_utf8();
            continue;
        }
        let d_start = p;
        while p < tail.len() {
            let c = tail[p..].chars().next().unwrap();
            if c.is_ascii_digit() || is_digit_group_sep(c) {
                p += c.len_utf8();
            } else {
                break;
            }
        }
        let amt_str = &tail[d_start..p];
        let u_start = skip_ws(tail, p);
        let mut u_end = u_start;
        if let Some(first_u) = tail[u_start..].chars().next() {
            if is_service_letter(first_u) {
                u_end += first_u.len_utf8();
                while u_end < tail.len() {
                    let c = tail[u_end..].chars().next().unwrap();
                    if is_service_letter(c) || c == '.' {
                        u_end += c.len_utf8();
                    } else {
                        break;
                    }
                }
                let paren_pos = skip_ws(tail, u_end);
                if tail[paren_pos..].starts_with('(') {
                    if let Some(close_rel) = tail[paren_pos + 1..].find(')') {
                        let inner = &tail[paren_pos + 1..paren_pos + 1 + close_rel];
                        if let Some(slash) = inner.find('/') {
                            let svc = inner[..slash].trim();
                            let op = &inner[slash + 1..];
                            if !svc.is_empty() && !op.is_empty() {
                                if let Some(amount) = parse_grouped_int(amt_str) {
                                    out.push(ServiceUnit {
                                        service: svc.to_string(),
                                        unit: tail[u_start..u_end].to_string(),
                                        amount,
                                    });
                                    p = paren_pos + 1 + close_rel + 1;
                                    continue;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    out
}

fn has_id_unknown_marker(line: &str) -> bool {
    let lower = line.to_ascii_lowercase();
    let mut from = 0usize;
    while let Some(rel) = lower[from..].find("id unknown") {
        let idx = from + rel;
        let mut after = idx + "id unknown".len();
        if lower[after..].starts_with('`') {
            after += 1;
        }
        let ws_end = skip_ws(line, after);
        if line[ws_end..].starts_with('\u{2014}') {
            return true;
        }
        from = idx + 1;
    }
    false
}

fn extract_call_id(line: &str, tail: &str) -> Option<String> {
    if has_id_unknown_marker(line) {
        return None;
    }
    let trimmed = tail.trim_end();
    let without_end = trimmed.strip_suffix('`')?;
    let start = without_end.rfind('`')?;
    let id = &without_end[start + 1..];
    if id.is_empty() || id.chars().any(|c| c.is_whitespace()) {
        None
    } else {
        Some(id.to_string())
    }
}

fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = y - if m <= 2 { 1 } else { 0 };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = if m > 2 { m - 3 } else { m + 9 };
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

fn parse_iso_utc_ms(s: &str) -> Option<i64> {
    // YYYY-MM-DDTHH:MM:SS.mmmZ (24 bytes)
    let b = s.as_bytes();
    if b.len() != 24 || b[4] != b'-' || b[7] != b'-' || b[10] != b'T' || b[13] != b':' || b[16] != b':' || b[19] != b'.' || b[23] != b'Z' {
        return None;
    }
    let y = s[0..4].parse::<i64>().ok()?;
    let m = s[5..7].parse::<i64>().ok()?;
    let d = s[8..10].parse::<i64>().ok()?;
    let hh = s[11..13].parse::<i64>().ok()?;
    let mm = s[14..16].parse::<i64>().ok()?;
    let ss = s[17..19].parse::<i64>().ok()?;
    let ms = s[20..23].parse::<i64>().ok()?;
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) || hh > 23 || mm > 59 || ss > 59 {
        return None;
    }
    let days = days_from_civil(y, m, d);
    Some((((days * 24 + hh) * 60 + mm) * 60 + ss) * 1000 + ms)
}

fn session_window_end(line: &str) -> Option<i64> {
    let ru_boundary = "\u{0433}\u{0440}\u{0430}\u{043d}\u{0438}\u{0446}\u{0430} ";
    let en_boundary = "window end ";
    for pat in [en_boundary, ru_boundary] {
        if let Some(idx) = line.find(pat) {
            let start = idx + pat.len();
            if start + 24 <= line.len() && line.is_char_boundary(start + 24) {
                if let Some(ms) = parse_iso_utc_ms(&line[start..start + 24]) {
                    return Some(ms);
                }
            }
        }
    }
    None
}

fn extract_batch_share(line: &str) -> Option<(&str, &str)> {
    let mut from = 0usize;
    while let Some(rel) = line[from..].find("(batch") {
        let idx = from + rel;
        let p = skip_ws(line, idx + "(batch".len());
        let d1_start = p;
        let mut p1 = p;
        while p1 < line.len() && line.as_bytes()[p1].is_ascii_digit() {
            p1 += 1;
        }
        if p1 > d1_start && p1 < line.len() && line.as_bytes()[p1] == b'/' {
            let d2_start = p1 + 1;
            let mut p2 = d2_start;
            while p2 < line.len() && line.as_bytes()[p2].is_ascii_digit() {
                p2 += 1;
            }
            if p2 > d2_start && p2 < line.len() && line.as_bytes()[p2] == b')' {
                return Some((&line[d1_start..p1], &line[d2_start..p2]));
            }
        }
        from = idx + 1;
    }
    None
}

fn make_dedup_key(
    line: &str,
    filename: &str,
    id: &str,
    tokens_raw: &str,
    cache_raw: &str,
    seconds_raw: &str,
) -> String {
    if line.contains("card-session-spend") {
        let win = session_window_end(line)
            .map(|v| v.to_string())
            .unwrap_or_default();
        return format!("{filename}|{id}|{win}");
    }
    if let Some((b1, b2)) = extract_batch_share(line) {
        return format!("{filename}|{id}|batch|{b1}/{b2}");
    }
    format!("{id}|{tokens_raw}|{cache_raw}|{seconds_raw}")
}

fn is_suspect_attempt_line(line: &str) -> bool {
    let lower = line.to_ascii_lowercase();
    let mut from = 0usize;
    while let Some(rel) = lower[from..].find('`') {
        let open = from + rel;
        if let Some(close_rel) = lower[open + 1..].find('`') {
            let close = open + 1 + close_rel;
            if close > open + 1 {
                let mut p = close + 1;
                if lower[p..].starts_with(',') {
                    p = skip_ws(&lower, p + 1);
                    if p + 11 <= lower.len() && is_iso_date_bytes(&lower.as_bytes()[p..p + 10]) && lower.as_bytes()[p + 10] == b':' {
                        p = skip_ws(&lower, p + 11);
                        if let Some(after_att) = consume_ci(&lower, p, "attempt") {
                            let mut q = skip_ws(&lower, after_att);
                            while q < lower.len() && lower.as_bytes()[q].is_ascii_digit() {
                                q += 1;
                            }
                            if q < lower.len() && lower.as_bytes()[q] == b',' {
                                return true;
                            }
                        }
                    }
                }
            }
            from = close + 1;
        } else {
            break;
        }
    }
    false
}

enum LineOutcome {
    Skip,
    Unparsed(String),
    Attempt(ParsedAttempt),
}

fn parse_spend_line(raw: &str, filename: &str) -> LineOutcome {
    let trimmed = raw.trim();
    if trimmed.is_empty() || !trimmed.starts_with('-') || !trimmed.contains(':') {
        return LineOutcome::Skip;
    }
    let line = to_english(trimmed);
    let dash_idx = match line.find('\u{2014}') {
        Some(i) => i,
        None => {
            return if is_suspect_attempt_line(&line) {
                LineOutcome::Unparsed(line)
            } else {
                LineOutcome::Skip
            };
        }
    };
    let head = &line[..dash_idx];
    if !head.starts_with('-') {
        return if is_suspect_attempt_line(&line) {
            LineOutcome::Unparsed(line)
        } else {
            LineOutcome::Skip
        };
    }
    let mut p = skip_ws(head, 1);
    if !head[p..].starts_with('`') {
        return if is_suspect_attempt_line(&line) {
            LineOutcome::Unparsed(line)
        } else {
            LineOutcome::Skip
        };
    }
    let node_start = p + 1;
    let node_end_rel = match head[node_start..].find('`') {
        Some(i) if i > 0 => i,
        _ => {
            return if is_suspect_attempt_line(&line) {
                LineOutcome::Unparsed(line)
            } else {
                LineOutcome::Skip
            };
        }
    };
    let node = &head[node_start..node_start + node_end_rel];
    p = node_start + node_end_rel + 1;
    if !head[p..].starts_with(',') {
        return if is_suspect_attempt_line(&line) {
            LineOutcome::Unparsed(line)
        } else {
            LineOutcome::Skip
        };
    }
    p = skip_ws(head, p + 1);
    if p + 11 > head.len() || !is_iso_date_bytes(&head.as_bytes()[p..p + 10]) || head.as_bytes()[p + 10] != b':' {
        return if is_suspect_attempt_line(&line) {
            LineOutcome::Unparsed(line)
        } else {
            LineOutcome::Skip
        };
    }
    p = skip_ws(head, p + 11);
    p = match consume_ci(head, p, "attempt,") {
        Some(n) => skip_ws(head, n),
        None => {
            return if is_suspect_attempt_line(&line) {
                LineOutcome::Unparsed(line)
            } else {
                LineOutcome::Skip
            };
        }
    };

    // Group 3: tokens (digits or unknown)
    let (tokens_raw, after_tok) = if let Some(after_u) = consume_ci(head, p, "unknown") {
        let kw_pos = skip_ws(head, after_u);
        if let Some(at) = consume_ci(head, kw_pos, "tokens").or_else(|| consume_ci(head, kw_pos, "token")) {
            if !next_is_ascii_alpha(head, at) {
                (&head[p..after_u], at)
            } else {
                return if is_suspect_attempt_line(&line) {
                    LineOutcome::Unparsed(line)
                } else {
                    LineOutcome::Skip
                };
            }
        } else {
            return if is_suspect_attempt_line(&line) {
                LineOutcome::Unparsed(line)
            } else {
                LineOutcome::Skip
            };
        }
    } else if let Some(res) = consume_grouped_digits_and_tokens(head, p) {
        res
    } else {
        return if is_suspect_attempt_line(&line) {
            LineOutcome::Unparsed(line)
        } else {
            LineOutcome::Skip
        };
    };
    p = after_tok;

    // Group 4 (opt): cache-read
    let mut cache_raw = "";
    let mut cache_read: Option<i64> = None;
    let mut cache_unknown = false;
    let p_ws = skip_ws(head, p);
    if head[p_ws..].starts_with('(') {
        let inner_start = skip_ws(head, p_ws + 1);
        if let Some(cu_end) = consume_ci(head, inner_start, "cache-read unknown") {
            let cp = skip_ws(head, cu_end);
            if head[cp..].starts_with(')') {
                cache_unknown = true;
                p = cp + 1;
            }
        } else if let Some((digits_end, after_cr)) = consume_grouped_digits_before_kw(head, inner_start, "cache-read") {
            let cp = skip_ws(head, after_cr);
            if head[cp..].starts_with(')') {
                cache_raw = &head[inner_start..digits_end];
                cache_read = parse_grouped_int(cache_raw);
                p = cp + 1;
            }
        }
    }

    // Optional output tokens segment: , O out | , out unknown
    let p_out_ws = p;
    if head[p_out_ws..].starts_with(',') {
        let q = skip_ws(head, p_out_ws + 1);
        if let Some(after_ou) = consume_ci(head, q, "out unknown") {
            p = after_ou;
        } else if let Some((_, after_out)) = consume_grouped_digits_before_kw(head, q, "out") {
            p = after_out;
        }
    }

    // Group 5 (opt): , (\d+|unknown) s
    let mut seconds_raw = "";
    let mut seconds: Option<i64> = None;
    let mut seconds_unknown = false;
    if head[p..].starts_with(',') {
        let q = skip_ws(head, p + 1);
        if let Some(after_u) = consume_ci(head, q, "unknown") {
            let sp = skip_ws(head, after_u);
            if let Some(after_s) = consume_ci(head, sp, "s") {
                if !next_is_ascii_alpha(head, after_s) {
                    seconds_raw = &head[q..after_u];
                    seconds_unknown = true;
                    p = after_s;
                }
            }
        } else {
            let mut d_end = q;
            while d_end < head.len() && head.as_bytes()[d_end].is_ascii_digit() {
                d_end += 1;
            }
            if d_end > q {
                let sp = skip_ws(head, d_end);
                if let Some(after_s) = consume_ci(head, sp, "s") {
                    if !next_is_ascii_alpha(head, after_s) {
                        seconds_raw = &head[q..d_end];
                        seconds = seconds_raw.parse::<i64>().ok();
                        p = after_s;
                    }
                }
            }
        }
    }

    // Group 6 (opt): , (\d+) turns?
    let mut turns: Option<i64> = None;
    if head[p..].starts_with(',') {
        let q = skip_ws(head, p + 1);
        let mut d_end = q;
        while d_end < head.len() && head.as_bytes()[d_end].is_ascii_digit() {
            d_end += 1;
        }
        if d_end > q {
            let tp = skip_ws(head, d_end);
            if let Some(after_t) = consume_ci(head, tp, "turns").or_else(|| consume_ci(head, tp, "turn")) {
                if !next_is_ascii_alpha(head, after_t) {
                    turns = head[q..d_end].parse::<i64>().ok();
                    p = after_t;
                }
            }
        }
    }

    // Group 7-8 (opt): , $X.Y (provider/model)
    let mut usd: Option<f64> = None;
    if head[p..].starts_with(',') {
        let q = skip_ws(head, p + 1);
        if head[q..].starts_with('$') {
            let num_start = q + 1;
            let mut num_end = num_start;
            while num_end < head.len()
                && (head.as_bytes()[num_end].is_ascii_digit() || head.as_bytes()[num_end] == b'.')
            {
                num_end += 1;
            }
            if num_end > num_start {
                let pp = skip_ws(head, num_end);
                if head[pp..].starts_with('(') {
                    if let Some(close_rel) = head[pp + 1..].find(')') {
                        if close_rel > 0 {
                            usd = head[num_start..num_end].parse::<f64>().ok();
                            p = pp + 1 + close_rel + 1;
                        }
                    }
                }
            }
        }
    }

    let tail = &head[p..];
    let lower_line = line.to_ascii_lowercase();
    let tokens_is_unknown = {
        let mut found = false;
        let mut from = 0usize;
        while let Some(rel) = lower_line[from..].find("attempt,") {
            let q = skip_ws(&lower_line, from + rel + "attempt,".len());
            if let Some(after_u) = consume_ci(&lower_line, q, "unknown") {
                let tp = skip_ws(&lower_line, after_u);
                if consume_ci(&lower_line, tp, "token").is_some() {
                    found = true;
                    break;
                }
            }
            from += rel + 1;
        }
        found
    };
    let tokens = if tokens_is_unknown {
        None
    } else {
        match parse_grouped_int(tokens_raw) {
            Some(v) => Some(v),
            None => return LineOutcome::Unparsed(line),
        }
    };

    let cache_is_unknown = cache_unknown
        || lower_line
            .find('(')
            .map(|_| {
                let mut from = 0usize;
                while let Some(rel) = lower_line[from..].find('(') {
                    let open = from + rel;
                    if let Some(close_rel) = lower_line[open + 1..].find(')') {
                        if lower_line[open + 1..open + 1 + close_rel].trim() == "cache-read unknown" {
                            return true;
                        }
                    }
                    from = open + 1;
                }
                false
            })
            .unwrap_or(false);
    let call_id_unknown = has_id_unknown_marker(&line);
    let call_id = extract_call_id(&line, tail);
    let dedup_key = call_id
        .as_deref()
        .map(|id| make_dedup_key(&line, filename, id, tokens_raw, cache_raw, seconds_raw));

    LineOutcome::Attempt(ParsedAttempt {
        node: node.to_string(),
        engine: extract_engine_tag(&line),
        tokens,
        tokens_unknown: tokens_is_unknown,
        cache_read,
        cache_unknown: cache_read.is_none() && cache_is_unknown,
        seconds,
        seconds_unknown,
        turns,
        call_id_unknown,
        dedup_key,
        usd,
        ext_units: extract_service_units(tail),
    })
}

fn parse_role_marker(line: &str) -> Option<RoleDelta> {
    let s = line.trim_start();
    let after_dash = s.strip_prefix('-')?;
    let p = skip_ws(after_dash, 0);
    if !after_dash[p..].starts_with('`') {
        return None;
    }
    let close = after_dash[p + 1..].find('`')?;
    if close == 0 {
        return None;
    }
    let p = p + 1 + close + 1;
    let after_comma = after_dash[p..].strip_prefix(',')?;
    let p = skip_ws(after_comma, 0);
    if p + 11 > after_comma.len()
        || !is_iso_date_bytes(&after_comma.as_bytes()[p..p + 10])
        || after_comma.as_bytes()[p + 10] != b':'
    {
        return None;
    }
    let p = skip_ws(after_comma, p + 11);
    let after_role = consume_ci(after_comma, p, "role ")?;
    let (kind, after_kind) = if let Some(n) = consume_ci(after_comma, after_role, "created:") {
        ("created", n)
    } else {
        let n = consume_ci(after_comma, after_role, "extended:")?;
        ("extended", n)
    };
    let r_start = skip_ws(after_comma, after_kind);
    let mut r_end = r_start;
    while r_end < after_comma.len() {
        let b = after_comma.as_bytes()[r_end];
        if b.is_ascii_alphanumeric() || b == b'.' || b == b'_' || b == b'-' {
            r_end += 1;
        } else {
            break;
        }
    }
    if r_end == r_start {
        return None;
    }
    Some(RoleDelta {
        kind: kind.to_string(),
        role: after_comma[r_start..r_end].to_string(),
    })
}

fn extract_card_tally(filename: &str, text: &str) -> CardTallyData {
    let mut attempts = Vec::new();
    let mut unparsed = Vec::new();
    let mut roles = Vec::new();
    let mut in_history = false;
    let mut in_fence = false;

    for (idx, raw) in text.lines().enumerate() {
        match parse_spend_line(raw, filename) {
            LineOutcome::Attempt(a) => attempts.push(a),
            LineOutcome::Unparsed(u) => unparsed.push(UnparsedLine {
                file: filename.to_string(),
                line_no: idx + 1,
                line: u,
            }),
            LineOutcome::Skip => {}
        }

        let trimmed = raw.trim_start();
        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if !in_fence {
            if let Some(heading) = parse_h2_heading(raw) {
                in_history = heading.eq_ignore_ascii_case("History")
                    || heading == LOCALIZED_ZONE_ALIASES[2];
                continue;
            }
        }
        if in_history {
            if let Some(delta) = parse_role_marker(raw) {
                roles.push(delta);
            }
        }
    }

    CardTallyData {
        filename: filename.to_string(),
        attempts,
        unparsed,
        roles,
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

    #[test]
    fn board_tally_aggregates_attempts_dedup_and_roles() {
        let tb = TempBoard::new("tally");
        let body1 = concat!(
            "## Task\nt\n\n## Kit\n\n## History\n",
            "- `Kit`, 2026-12-01: role created: run-sample - profile.md\n",
            "- `Run`, 2026-12-01: attempt, 12 000 tokens (8 000 cache-read), 500 out, 42 s, 3 turns, $0.002500 (openrouter/test), `abc12345` \u{2014} gemini: did work\n",
            "- `Run`, 2026-12-01: attempt, unknown tokens (cache-read unknown), out unknown, unknown s, `id unknown` \u{2014} gemini: cli run\n",
            "\n## Result\nok"
        );
        let body2 = concat!(
            "## Task\nt\n\n## Kit\n\n## History\n",
            "- `Run`, 2026-12-01: attempt, 12 000 tokens (8 000 cache-read), 500 out, 42 s, 3 turns, $0.002500 (openrouter/test), `abc12345` \u{2014} gemini: dup line\n",
            "- `Kit`, 2026-12-02: role extended: run-sample - updated\n",
            "\n## Result\nok"
        );
        tb.write_card(
            false,
            950,
            "tally-one",
            &make_card("\"todo\"", "\"Run\"", "2026-12-01", "[\"goal-alpha\", \"route-6\"]", body1),
        );
        tb.write_card(
            true,
            951,
            "tally-two",
            &make_card("\"done\"", "null", "2026-12-02", "[\"goal-alpha\", \"route-6\"]", body2),
        );
        tb.write_card(
            true,
            952,
            "tally-demo",
            &make_card("\"done\"", "null", "2026-12-02", "[\"goal-alpha\", \"route-6\", \"demo\"]", body1),
        );

        let report = scan_board_with_options(&tb.root, &[], true);
        assert_eq!(report.cards, 3);
        let t = report.tally.as_ref().expect("tally should be present");
        assert_eq!(t.files_processed, 2, "demo card should be skipped");
        assert_eq!(t.cards_with_attempt, 2);
        assert_eq!(t.total_attempts, 2, "duplicate call id should collapse");
        assert_eq!(t.total_tokens, 12000);
        assert_eq!(t.total_tokens_unknown, 1);
        assert_eq!(t.total_cache_read, 8000);
        assert_eq!(t.total_seconds, 42);
        assert_eq!(t.total_seconds_unknown, 1);
        assert_eq!(t.total_turns, 3);
        assert_eq!(t.total_usd, 0.0025);
        assert_eq!(t.roles_created, 1);
        assert_eq!(t.roles_extended, 1);

        let root_str = tb.root.to_str().unwrap();
        assert_eq!(run(&args(&["--root", root_str, "--tally", "--json"])), 0);
    }

    #[test]
    fn boards_json_v2_contract_validation_and_epic_matching() {
        let valid_v2 = r#"{
            "version": 1,
            "contract_version": "2.0",
            "stage_model": "stage:executor",
            "boards": [
                {"number": 1, "code": "analytics", "owner": "Broker", "lane_class": "workshop", "stage_chain": ["spec:broker", "kit:broker", "run:broker", "intent:intent", "human:human", "core:core"], "side_helpers": ["executor"], "approval_mode": "human_required", "exit_gate": "model_registry_valid"},
                {"number": 2, "code": "structure", "owner": "Archivist", "lane_class": "workshop", "stage_chain": ["spec:archivist", "kit:archivist", "run:archivist", "core:core"], "side_helpers": ["executor"], "approval_mode": "core_auto_human_on_alert", "exit_gate": "archivist_auto_gate"},
                {"number": 3, "code": "protocol", "owner": "Kit", "lane_class": "gateway", "stage_chain": ["spec:plumb", "kit:kit", "run:kit"], "side_helpers": [], "approval_mode": "gateway_no_human", "exit_gate": "role_quality_gate"},
                {"number": 4, "code": "resources", "owner": "Describer", "lane_class": "workshop", "stage_chain": ["spec:cards", "kit:describer", "run:describer", "core:core"], "side_helpers": ["executor"], "approval_mode": "core_auto_human_on_alert", "exit_gate": "describer_auto_gate"},
                {"number": 5, "code": "balance", "owner": "Core", "lane_class": "workshop", "stage_chain": ["spec:core", "kit:core", "run:core", "human:human", "core:core"], "side_helpers": ["archivist", "describer", "executor"], "approval_mode": "human_on_verdict", "exit_gate": "core_cycle_verdict"},
                {"number": 6, "code": "discussion", "owner": "Spec", "lane_class": "workshop", "stage_chain": ["intent:intent", "spec:spec", "kit:spec", "run:spec", "intent:intent", "human:human", "core:core"], "side_helpers": ["broker", "plumb", "archivist", "describer", "executor"], "approval_mode": "human_on_plan", "exit_gate": "spec_slice_ready"},
                {"number": 7, "code": "channels", "owner": "Run", "lane_class": "production", "stage_chain": ["spec:spec/intent", "kit:plumb/kit?", "run:run", "intent:intent", "human:human", "core:core"], "side_helpers": ["broker", "plumb", "archivist", "describer", "executor"], "approval_mode": "human_on_accept", "exit_gate": "check_ready_green"},
                {"number": 8, "code": "competencies", "owner": "Plumb", "lane_class": "gateway", "stage_chain": ["spec:spec/kit", "kit:plumb", "run:plumb"], "side_helpers": [], "approval_mode": "gateway_no_human", "exit_gate": "plumb_reading_recorded"},
                {"number": 9, "code": "results", "owner": "Intent", "lane_class": "production", "stage_chain": ["intent:intent", "spec:intent", "kit:intent", "run:intent", "intent:intent", "human:human", "core:core"], "side_helpers": ["archivist", "describer", "executor"], "approval_mode": "human_required", "exit_gate": "human_confirmed"},
                {"number": 10, "code": "template", "owner": "Executor", "lane_class": "workshop", "stage_chain": ["spec:core", "kit:executor", "run:executor", "core:core"], "side_helpers": [], "approval_mode": "core_only", "exit_gate": "hygiene_check_green"}
            ]
        }"#;

        let contract = parse_boards_contract(valid_v2).expect("valid v2 contract");
        let findings = validate_boards_contract(&contract);
        assert!(findings.is_empty(), "unexpected v2 findings: {findings:?}");

        assert_eq!(
            match_board_epic("3. Protocol", &contract.boards).map(|b| b.owner.as_str()),
            Some("Kit")
        );
        assert_eq!(
            match_board_epic("balance", &contract.boards).map(|b| b.number),
            Some(5)
        );
        assert!(match_board_epic("99. Unknown", &contract.boards).is_none());

        // Broken v2 contract: Epic 5 with intent slot + unknown side_helper + wrong gateway class.
        let mut bad = contract.clone();
        bad.boards[4].stage_chain.push("spec:intent".to_string());
        bad.boards[0].side_helpers.push("rogue-helper".to_string());
        bad.boards[2].lane_class = "workshop".to_string();
        let bad_findings = validate_boards_contract(&bad);
        assert!(
            bad_findings.iter().any(|f| f.contains("forbids intent")),
            "expected epic 5 intent finding: {bad_findings:?}"
        );
        assert!(
            bad_findings.iter().any(|f| f.contains("rogue-helper")),
            "expected helper allowlist finding: {bad_findings:?}"
        );
        assert!(
            bad_findings.iter().any(|f| f.contains("expected lane_class 'gateway'")),
            "expected gateway finding: {bad_findings:?}"
        );

        // Integration with scan_board when .forma/board/boards.json is present.
        let tb = TempBoard::new("boards-v2");
        let board_cfg = tb.root.join(".forma").join("board");
        fs::create_dir_all(&board_cfg).unwrap();
        fs::write(board_cfg.join("boards.json"), valid_v2).unwrap();
        let report = scan_board(&tb.root, &[]);
        assert!(report.findings.is_empty(), "unexpected: {:?}", report.findings);
    }
}
