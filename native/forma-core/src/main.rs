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
         \x20 forma-core guard <PreToolUse|PostToolUse|PreInvocation|PostInvocation>\n\
         \x20 forma-core scrub [--file <path> | --stdin] [--root <dir>] [--site <host[,host]>] [--mode <secrets|clean-zone|scrub|all>] [--format <default|plumb>]\n\
         \x20 forma-core board [--root <dir>] [--card <NNN>] [--tally] [--json]\n\
         \x20 forma-core digest <dir> [--json] [--skip-dir <name>] [--exclude <rel>] [--no-default-exclude]\n\
         \x20 forma-core index <transcript|graph> [args...]\n\
         \x20 forma-core health [--json]"
    );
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
