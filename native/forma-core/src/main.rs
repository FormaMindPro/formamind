pub mod board;
pub mod digest;
pub mod guard;
pub mod health;
pub mod index;
pub mod json;
pub mod scrub;

use std::env;
use std::process;

fn print_usage() {
    eprintln!(
        "forma-core 0.1.0\n\
         Usage:\n\
         \x20 forma-core --version\n\
         \x20 forma-core --self-test\n\
         \x20 forma-core guard <PreToolUse|PostToolUse|PreInvocation|PostInvocation>\n\
         \x20 forma-core scrub [--file <path> | --stdin] [--root <dir>] [--site <host[,host]>] [--mode <secrets|clean-zone|scrub|all>] [--format <default|plumb>]\n\
         \x20 forma-core board [--root <dir>] [--card <NNN>] [--tally] [--json]\n\
         \x20 forma-core digest <dir> [--json] [--skip-dir <name>] [--exclude <rel>] [--no-default-exclude]\n\
         \x20 forma-core index <transcript|graph> [args...]\n\
         \x20 forma-core health [--json]"
    );
}

fn run_self_test() -> i32 {
    use std::path::Path;

    let root = Path::new(".");
    let mut checks = 0usize;
    let mut failures: Vec<String> = Vec::new();

    let mut check = |name: &str, ok: bool| {
        checks += 1;
        if !ok {
            failures.push(name.to_string());
        }
    };

    // 1. Epic 3 Kit role-only boundaries.
    check(
        "kit_role_path_allow_canon",
        guard::is_kit_role_path(
            ".forma/protocol/skills/forma/core/agents-canon/run/run-sample.md",
            root,
        ),
    );
    check(
        "kit_role_path_allow_ext",
        guard::is_kit_role_path(
            "project/extensions/custom/claude/agents/run/run-sample.md",
            root,
        ),
    );
    check(
        "kit_protocol_path_deny",
        guard::is_kit_forbidden_protocol_path(".forma/board/boards.json", root),
    );

    // 2. 5-helper allowlist.
    check(
        "helper_allowlist_five",
        guard::HELPER_ROLES.len() == 5
            && guard::HELPER_ROLES.iter().all(|h| guard::is_allowed_helper(h))
            && !guard::is_allowed_helper("unknown-helper"),
    );

    // 3. Epic 5 Core internal slots (no intent).
    check(
        "epic5_core_slots_valid",
        guard::EPIC5_CORE_SLOTS
            .iter()
            .all(|s| guard::validate_epic5_slot(s).is_ok())
            && guard::validate_epic5_slot("spec:intent").is_err(),
    );

    // 4. Write-law and delete-guard smoke check via guard_payload.
    let deny_law = json::parse(
        r#"{"agent_type":"intent","toolCall":{"name":"write_file","args":{"Path":"GOAL.md","Content":"x"}}}"#,
    )
    .ok()
    .map(|p| !guard::guard_payload(&p, root, false).allow)
    .unwrap_or(false);
    check("write_law_deny_goal_md", deny_law);

    let deny_del = json::parse(
        r#"{"agent_type":"intent","toolCall":{"name":"run_command","args":{"CommandLine":"rm -rf .forma"}}}"#,
    )
    .ok()
    .map(|p| !guard::guard_payload(&p, root, false).allow)
    .unwrap_or(false);
    check("delete_guard_deny_forma", deny_del);

    // 5. Health threshold smoke check.
    check(
        "health_classify_smoke",
        health::classify_health(50.0, 16.0, 10.0) == "OK"
            && health::classify_health(95.0, 1.0, 95.0) == "CRITICAL",
    );

    // 6. boards.json v2 contract smoke check when present in workspace.
    if let Some(res) = board::load_boards_contract(root) {
        let ok = res
            .map(|c| board::validate_boards_contract(&c).is_empty())
            .unwrap_or(false);
        check("workspace_boards_v2_valid", ok);
    }

    if failures.is_empty() {
        println!("forma-core --self-test: ok ({checks} checks)");
        0
    } else {
        eprintln!(
            "forma-core --self-test: FAILED ({}/{checks}): {}",
            failures.len(),
            failures.join(", ")
        );
        1
    }
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.is_empty() {
        print_usage();
        process::exit(2);
    }
    let code = match args[0].as_str() {
        "--version" | "-V" => {
            println!("forma-core {}", env!("CARGO_PKG_VERSION"));
            0
        }
        "--self-test" | "--selftest" => run_self_test(),
        "--help" | "-h" | "help" => {
            print_usage();
            0
        }
        "guard" => guard::run(&args[1..]),
        "scrub" => scrub::run(&args[1..]),
        "board" => board::run(&args[1..]),
        "digest" => digest::run(&args[1..]),
        "index" => index::run(&args[1..]),
        "health" => health::run(&args[1..]),
        other => {
            eprintln!("forma-core: unknown subcommand '{other}'");
            print_usage();
            2
        }
    };
    process::exit(code);
}
