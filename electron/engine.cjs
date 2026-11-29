// Applies / reverts tweaks and keeps backups of the original values so every
// change can be undone exactly.
const fs = require('fs');
const path = require('path');
const ps = require('./powershell.cjs');

let backupFile = null;
let backups = {};

function init(dataDir) {
  backupFile = path.join(dataDir, 'backups.json');
  try {
    backups = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  } catch {
    backups = {};
  }
}

function save() {
  fs.writeFileSync(backupFile, JSON.stringify(backups, null, 2));
}

function hasBackup(id) {
  return Object.prototype.hasOwnProperty.call(backups, id);
}

// ---------------------------------------------------------------- checks

function registryCheckExpr(t) {
  return t.registry
    .map((r) => `("$((Get-RegVal ${ps.psStr(r.path)} ${ps.psStr(r.name)}).value)" -eq ${ps.psStr(String(r.value))})`)
    .join(' -and ');
}

/** Returns { [tweakId]: boolean } for every tweak in the list, in one PowerShell call. */
async function getStates(list) {
  if (!list.length) return {};
  const parts = ['$out = [ordered]@{}'];
  for (const t of list) {
    const body = t.type === 'registry' ? registryCheckExpr(t) : `& { ${t.check} }`;
    parts.push(`try { $out[${ps.psStr(t.id)}] = [bool](${body}) } catch { $out[${ps.psStr(t.id)}] = $false }`);
  }
  parts.push('$out | ConvertTo-Json -Compress');
  return (await ps.runJson(parts.join('\n'))) || {};
}

// ---------------------------------------------------------------- apply / revert

async function apply(t) {
  if (t.type === 'registry') {
    // 1. Read and store the original values (only the first time, so applying
    //    twice never overwrites the true originals).
    if (!hasBackup(t.id)) {
      const read = t.registry
        .map((r) => `Get-RegVal ${ps.psStr(r.path)} ${ps.psStr(r.name)}`)
        .join('\n');
      let originals = await ps.runJson(`$r = @(\n${read}\n)\nConvertTo-Json -InputObject $r -Compress -Depth 4`);
      if (!Array.isArray(originals)) originals = [originals];
      backups[t.id] = {
        registry: t.registry.map((r, i) => ({ path: r.path, name: r.name, ...originals[i] })),
      };
      save();
    }
    // 2. Write the new values.
    const write = t.registry
      .map((r) => `Set-RegVal ${ps.psStr(r.path)} ${ps.psStr(r.name)} ${ps.psStr(r.type)} ${ps.psLit(r.value)}`)
      .join('\n');
    await ps.run(write);
  } else {
    const out = await ps.run(t.apply);
    if (!hasBackup(t.id)) {
      backups[t.id] = { script: out.split(/\r?\n/).pop() || '' };
      save();
    }
  }
}

const RESTORABLE = new Set(['DWord', 'QWord', 'String', 'ExpandString']);

async function revert(t) {
  const b = backups[t.id];
  if (t.type === 'registry') {
    const lines = [];
    const entries = b?.registry || t.registry.map((r) => ({ path: r.path, name: r.name, exists: false }));
    for (const e of entries) {
      if (e.exists && RESTORABLE.has(e.kind)) {
        lines.push(`Set-RegVal ${ps.psStr(e.path)} ${ps.psStr(e.name)} ${ps.psStr(e.kind)} ${ps.psLit(e.value)}`);
      } else if (!e.exists) {
        lines.push(`Remove-RegVal ${ps.psStr(e.path)} ${ps.psStr(e.name)}`);
      }
      // Other value kinds (binary etc.) were never touched by our tweaks' types,
      // so leave them be.
    }
    if (lines.length) await ps.run(lines.join('\n'));
  } else {
    await ps.run(`$Backup = ${ps.psStr(b?.script || '')}\n${t.revert}`);
  }
  delete backups[t.id];
  save();
}

function backedUpIds() {
  return Object.keys(backups);
}

module.exports = { init, getStates, apply, revert, hasBackup, backedUpIds };
