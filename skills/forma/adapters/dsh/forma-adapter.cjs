'use strict';

/**
 * The DeepSeek Harness (DSH) adapter for the Forma core.
 *
 * The core finds it by itself - the `forma-adapter.cjs` file in a root directory whose name starts
 * with a dot; the object's shape and the missing-field substitution live in the header of
 * `.forma/dashboard/lib/engines.cjs`. The engine's own facts are in `.dsh/rules/dsh-8.md`; the shape
 * fit is checked by `.dsh/tests/test-dsh-adapter.cjs`.
 *
 * What only this engine knows:
 *  - capabilities: the host can call subagents (`subagent`) and steer or continue them
 *    (`send_message`), so a parallel node gets its own context; it has no file hooks (the protocol
 *    reactions are carried by the forma-engine plugin), so hooks are false. MCP is live: the host
 *    profile bundle `@deepseek-ai/dsh-mcp-client` carries the `vibeforma` server and the journal
 *    shows `mcp__vibeforma__*` calls. The MCP configuration belongs to the host profile, not to the
 *    zone - `sources.mcpConfigs` stays empty by fact, and the probe takes the host-level evidence.
 *  - isolation: the channels only. The isolation contract also asks for a git worktree per parallel
 *    agent; this host has no worktree tooling and the project has no commit a worktree could branch
 *    from, so `worktree` is false and the probe records the gap - the mode stays "subagent", never
 *    "full".
 *  - nodeModels: the five node defaults - a human decision (see `.dsh/rules/dsh-8.md`,
 *    "Models per node"); this table is the edit point, not an aggregate table elsewhere.
 *  - sources: every path is relative to the project root, so the zone travels into any Forma project.
 *  - parseUsage: the DSH `TokenUsage` counts are DISJOINT - `inputTokens` is the uncached input only,
 *    `cacheReadTokens`/`cacheWriteTokens` are reported separately, and the billed input is the sum of
 *    the three (verified against the installed distribution's `docs/subsystems/llm-streaming.md`).
 *    That is exactly the core's canonical shape: tokens_in is the input WITHOUT the cache. A step or
 *    ledger record without usage data at all yields `null`, never zeros.
 *
 * The adapter carries no model/credential values of its own beyond the node defaults above: the
 * runtime is configured by the host profile, and credentials live per AGENTS.md prohibition 15.
 */

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * A DSH step or ledger record -> the canonical usage counters, or `null` when the source carries no
 * usage at all. The usage block is looked up under `step.message.usage`, `step.usage`, or the step
 * itself (the dashboard hands a flat step). Counts the source did not return stay `null`, never 0.
 */
function parseUsage(step) {
  if (!step || typeof step !== 'object') return null;
  const source = (step.message && step.message.usage) || step.usage || step;
  if (!source || typeof source !== 'object') return null;

  const pick = (keys) => {
    for (const key of keys) {
      const n = asNumber(source[key]);
      if (n != null) return n;
    }
    return null;
  };

  const cacheRead = pick(['cacheReadTokens', 'cache_read_input_tokens', 'cache_read_tokens', 'cache_read', 'inputCacheRead', 'cachedContentTokenCount']);
  const cacheWrite = pick(['cacheWriteTokens', 'cache_creation_input_tokens', 'cache_write_tokens', 'cache_write', 'inputCacheCreation']);

  // The host's `inputTokens` is the uncached input by contract; a provider total that folds the cache
  // in is accepted only as a fallback, with the cache subtracted back out.
  let tokensIn = pick(['inputTokens', 'input_tokens', 'tokens_in', 'input']);
  if (tokensIn == null) {
    const promptTotal = pick(['promptTokenCount', 'prompt_token_count']);
    if (promptTotal != null) tokensIn = Math.max(0, promptTotal - (cacheRead || 0) - (cacheWrite || 0));
  }

  const tokensOut = pick(['outputTokens', 'output_tokens', 'tokens_out', 'output', 'completion_tokens', 'candidatesTokenCount']);

  if (tokensIn == null && tokensOut == null && cacheRead == null && cacheWrite == null) return null;

  return {
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cache_read: cacheRead,
    cache_write: cacheWrite,
  };
}

module.exports = {
  engine: 'deepseek-harness',
  id: 'dsh',
  spendTag: 'dsh',

  // The engine contract (ENGINE-CONTRACT.md): the sources, the capabilities, the node -> model table,
  // the write zones. Every path is relative to the project root; the zone travels between projects.
  sources: {
    rolesDir: '.dsh/agents',
    onDemandRolesDir: '.dsh/agents/on-demand',
    runRolesDir: '.dsh/agents/run',
    scriptsDir: '.dsh/scripts',
    skillsDir: '.dsh/skills',
    testsDir: '.dsh/tests',
    mcpConfigs: [],
  },
  capabilities: { subagents: true, sendMessage: true, hooks: false, mcp: true },
  // The second half of the isolation contract (a worktree per parallel agent) is declared absent, and
  // the gap says so: separate context only. The probe keeps the channels promised and available.
  isolation: {
    worktree: false,
    gap: 'worktree is not available in this host: separate context only (subagent)',
  },
  nodeModels: {
    Intent: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
    Spec: { model: 'opencode-go/deepseek-v4-pro', effort: 'high' },
    Kit: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
    Run: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
    Core: { model: 'opencode-go/deepseek-v4-pro', effort: 'high' },
  },
  writeZones: ['.dsh', '.devtool/features'],
  engineRulesFile: '.dsh/rules/dsh-8.md',

  parseUsage,
};
