// Runs PowerShell scripts on Windows. Scripts are written to a temp .ps1 file
// (inside the app's own data folder, so the temp cleaner never deletes them
// mid-run) and executed with -File to avoid command-line quoting problems.
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let scriptDir = null;

function init(dir) {
  scriptDir = dir;
  fs.mkdirSync(scriptDir, { recursive: true });
}

const PRELUDE = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Get-RegVal($p, $n) {
  if (Test-Path -LiteralPath $p) {
    $k = Get-Item -LiteralPath $p
    if ($k.GetValueNames() -contains $n) {
      return [pscustomobject]@{
        exists = $true
        value  = $k.GetValue($n, $null, 'DoNotExpandEnvironmentNames')
        kind   = $k.GetValueKind($n).ToString()
      }
    }
  }
  return [pscustomobject]@{ exists = $false; value = $null; kind = $null }
}

function Set-RegVal($p, $n, $t, $v) {
  if (-not (Test-Path -LiteralPath $p)) { New-Item -Path $p -Force | Out-Null }
  New-ItemProperty -LiteralPath $p -Name $n -PropertyType $t -Value $v -Force | Out-Null
}

function Remove-RegVal($p, $n) {
  if (Test-Path -LiteralPath $p) {
    Remove-ItemProperty -LiteralPath $p -Name $n -ErrorAction SilentlyContinue
  }
}
`;

/** Quote a JS value as a PowerShell single-quoted string literal. */
function psStr(s) {
  return "'" + String(s).replace(/'/g, "''") + "'";
}

/** Turn a JS value into a PowerShell literal (numbers stay numbers). */
function psLit(v) {
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '$true' : '$false';
  if (v === null || v === undefined) return '$null';
  return psStr(v);
}

function run(script, { timeout = 120000 } = {}) {
  if (process.platform !== 'win32') {
    return Promise.reject(new Error('Shills system tweaks only work on Windows.'));
  }
  if (!scriptDir) throw new Error('powershell.init() was not called');
  const file = path.join(scriptDir, `shills-${crypto.randomBytes(6).toString('hex')}.ps1`);
  // UTF-8 with BOM so Windows PowerShell 5.1 reads non-ASCII paths correctly.
  fs.writeFileSync(file, '﻿' + PRELUDE + '\n' + script, 'utf8');
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file],
      { windowsHide: true, timeout, maxBuffer: 16 * 1024 * 1024 },
      (err, stdout, stderr) => {
        fs.unlink(file, () => {});
        if (err) {
          const msg = (stderr || '').trim() || err.message;
          reject(new Error(msg.split('\n').slice(0, 4).join('\n')));
        } else {
          resolve(String(stdout).trim());
        }
      }
    );
  });
}

async function runJson(script, opts) {
  const out = await run(script, opts);
  const lines = out.split(/\r?\n/).filter(Boolean);
  // ConvertTo-Json -Compress output is the last line.
  return JSON.parse(lines[lines.length - 1] || 'null');
}

module.exports = { init, run, runJson, psStr, psLit };
