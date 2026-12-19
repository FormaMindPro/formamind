# Executor · Codex role

Canonical role: `.claude/agents/executor.md`. Read it completely; this file is only its Codex adapter.

- Unified helper for `Core` and `Intent` (`suite | dossier | graph`, `omitClaudeMd: true`).
- Ignore Claude YAML frontmatter and apply `.codex/CLAUDE-COMPAT.md` to Claude tools, skills, scripts, MCP, and subagent references.
- Codex mechanics and model settings come from `.codex/CODEX-8.md` and the matching agent TOML; they never replace the canonical body.
- An unavailable live tool is an environment limitation and follows the route; it is never silently substituted.
