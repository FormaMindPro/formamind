# Codex PreToolUse deletion guard: thin wrapper delegating to native forma-core guard PreToolUse
# (when present and FORMA_DISABLE_NATIVE != '1') or core/rules/guard-delete.cjs via Node.js.
# Preserves -InputPayload / stdin, .codex/hooks/.delete-unlock one-time marker, and Codex deny JSON.
param([string]$InputPayload)
$ErrorActionPreference = 'Stop'

$inputText = $InputPayload
if ([string]::IsNullOrWhiteSpace($inputText) -and $null -ne $input) {
    $inputText = ($input | Out-String)
}
if ([string]::IsNullOrWhiteSpace($inputText)) {
    try { $inputText = [Console]::In.ReadToEnd() } catch {}
}
if ([string]::IsNullOrWhiteSpace($inputText)) { exit 0 }

$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

function Write-CodexDeny([string]$Reason) {
    @{
        hookSpecificOutput = @{
            hookEventName = 'PreToolUse'
            permissionDecision = 'deny'
            permissionDecisionReason = $Reason
        }
    } | ConvertTo-Json -Compress
}

function Test-ConsumeUnlock {
    $marker = Join-Path $repoRoot '.codex\hooks\.delete-unlock'
    if (Test-Path -LiteralPath $marker) {
        Remove-Item -LiteralPath $marker -Force
        return $true
    }
    return $false
}

# 1. Native forma-core fast path
if ($env:FORMA_DISABLE_NATIVE -ne '1') {
    $nativeBin = Join-Path $repoRoot '.forma\bin\forma-core.exe'
    if (Test-Path -LiteralPath $nativeBin) {
        $rawOut = $inputText | & $nativeBin guard PreToolUse 2>$null
        if ($LASTEXITCODE -eq 0 -and $rawOut) {
            try {
                $res = ($rawOut -join "`n") | ConvertFrom-Json -ErrorAction Stop
                if ($res.decision -eq 'deny') {
                    if (Test-ConsumeUnlock) { exit 0 }
                    Write-CodexDeny ([string]$res.reason)
                    exit 0
                }
                if ($res.decision -eq 'allow') { exit 0 }
            } catch {}
        }
    }
}

# 2. Core JS rulebook via Node.js
$coreCandidates = @(
    (Join-Path $repoRoot '.forma\rules\guard-delete.cjs'),
    (Join-Path $repoRoot '.forma\protocol\skills\forma\core\rules\guard-delete.cjs')
)
$corePath = $coreCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($corePath -and (Get-Command node -ErrorAction SilentlyContinue)) {
    $js = "const fs=require('fs'),c=require(process.argv[1]),r=process.argv[2];let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>s+=d).on('end',()=>{let j;try{j=JSON.parse(s)}catch{return}const ti=j&&j.tool_input||{};const cmd=typeof ti.command==='string'?ti.command:JSON.stringify(ti);if(!cmd)return;const res=c.checkCommand(cmd,r,{toolName:j.tool_name||'Bash'});if(res&&res.blocked){process.stdout.write(JSON.stringify({decision:'deny',reason:res.reason||'blocked'}))}});"
    $rawOut = $inputText | & node -e $js $corePath $repoRoot 2>$null
    if ($LASTEXITCODE -eq 0) {
        if ($rawOut) {
            try {
                $res = ($rawOut -join "`n") | ConvertFrom-Json -ErrorAction Stop
                if ($res.decision -eq 'deny') {
                    if (Test-ConsumeUnlock) { exit 0 }
                    Write-CodexDeny ([string]$res.reason)
                    exit 0
                }
            } catch {}
        }
        exit 0
    }
}

# 3. Minimal fallback when neither forma-core nor Node.js is available
try { $payload = $inputText | ConvertFrom-Json -ErrorAction Stop } catch { exit 0 }
$toolInput = $payload.tool_input
$command = ''
if ($null -ne $toolInput) {
    if ($toolInput.PSObject.Properties.Name -contains 'command') {
        $command = [string]$toolInput.command
    } else {
        $command = $toolInput | ConvertTo-Json -Depth 20 -Compress
    }
}
if ([string]::IsNullOrWhiteSpace($command)) { exit 0 }
$destructive = $command -match '(?i)(\brm\b|\brmdir\b|\bdel\b|\berase\b|Remove-Item|Clear-Content|git\s+clean|git\s+rm|\*\*\*\s+Delete File:)'
$protected = $command -match '(?i)((^|[^A-Za-z0-9_-])\.claude([\\/\s]|$)|(^|[^A-Za-z0-9_-])\.agents([\\/\s]|$)|(^|[^A-Za-z0-9_-])\.codex([\\/\s]|$)|(^|[^A-Za-z0-9_-])\.devtool([\\/\s]|$)|(^|[^A-Za-z0-9_-])manual([\\/\s]|$)|(^|[^A-Za-z0-9_-])living([\\/\s]|$)|(^|[^A-Za-z0-9_-])VARS([\\/\s]|$)|AGENTS\.md|CLAUDE\.md|gemini-8\.md|PROJECT\.md|CODEX-8\.md|GOAL\.md)'
if (-not ($destructive -and $protected)) { exit 0 }
if (Test-ConsumeUnlock) { exit 0 }
Write-CodexDeny 'Destructive change to a protected Form path was blocked. The human must explicitly authorize a one-use deletion exception.'
exit 0
