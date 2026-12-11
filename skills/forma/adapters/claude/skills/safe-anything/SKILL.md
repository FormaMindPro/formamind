---
name: safe-anything
description: "Security and supply-chain audit for AI coding agent configurations - engine zones (.claude, .agents, .dsh, .qoder, .zcode), MCP servers, permissions, secrets, SAST and lockfile vulnerabilities. Primary command: npx safe-anything . with a manual fallback checklist for unpinned npx MCPs, plain-text tokens, and overly permissive flags. Used by Run on config and integration tasks, by Core during cycle review, and by Broker when a new resource is proposed."
---

# safe-anything - audit the agent surface before it runs

An agent configuration is executable supply chain: engine zones, MCP servers, hooks, skills and permission rules all run with the human's credentials. Audit before adopting a new MCP server, skill, plugin or permission grant, and again at release. A finding is named by address and evidence, never by printing a secret value.

## Scope

- **Engine zones:** `.claude`, `.agents`, `.dsh`, `.qoder`, `.zcode`, `.codex` - settings, hooks, agents, skills, adapter contracts.
- **MCP servers:** every declared server - command, package source, version pin, environment it receives, tools it exposes.
- **Permissions:** tool allow-lists, auto-approve rules, shell access, network reach, write scope.
- **Secrets:** tokens and keys in config files, environment substitutes, docs and card material.
- **Code and lockfiles:** SAST findings in shipped scripts and hooks; known vulnerabilities in the lockfile's pinned dependencies.

## Primary command

Run the audit over the project root and keep its report with the task that asked for it:

```
npx safe-anything .
```

Treat the network risk of the runner itself as part of the audit: an unpinned `npx` invocation downloads whatever the registry serves today. Pin the version once a safe version is known, and record the pin where the command is documented. A clean run is evidence for the audit, not a substitute for the manual checklist below on surfaces the tool does not read.

## Manual fallback checklist

When the primary command is unavailable, or for any surface it does not cover, walk this list by hand and name each pass or finding.

1. **Unpinned npx MCPs** - any MCP server launched through `npx -y <package>` without an exact `@version` pin is a finding: the runnable code changes silently between runs. Pin the version in the server declaration, or vendor the server.
2. **Plain-text tokens** - search config, docs and scripts for token-shaped strings (long high-entropy values, `sk-` style keys, bearer tokens, private key blocks). A hit is reported by file and line with the value redacted, never quoted. Credentials live in exactly one designated place per kind; a card or doc names the credential and its status, never its value (credentials-zone parity). Documentation carries no secrets or private keys (docs-privacy parity).
3. **Overly permissive flags** - refuse and name: `--dangerously-skip-permissions` and equivalents, wildcard tool grants (`Bash(*)` without a command prefix), auto-approve of shell or network calls, write access outside the project tree, and MCP servers started with credentials they do not need in their environment.
4. **Lockfile vulnerabilities** - run the ecosystem's audit over the lockfile (`npm audit`, or the platform equivalent) and name each vulnerable package by its pinned version and the fixing version. An unpinned or missing lockfile is itself a finding.
5. **SAST on shipped code** - scan hooks, scripts and adapter code for command injection, unsafe deserialization, path traversal and secrets in output. A scanner hit needs a human-readable confirmation before it is reported as a finding, not only a pattern match.
6. **Skill and hook provenance** - every skill, hook and plugin the zone loads traces to the protocol source or a named project extension; an untracked executable in a zone is a finding until its origin is named.

## Report

One finding per line: **address** (file and, where it matters, line), **expected** (the safe form), **found** (the observed form, secrets redacted). Group by severity - blocker (secret exposed, unpinned remote code, unrestricted shell), major (overly permissive grant, vulnerable pinned dependency), minor (missing pin on a local tool, stale permission). The audit decides nothing about adoption by itself: the receiving node confirms, and a blocker is a stop with the address named, never silently worked around.
