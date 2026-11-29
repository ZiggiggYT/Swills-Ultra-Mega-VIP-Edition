const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const ps = require('./powershell.cjs');
const engine = require('./engine.cjs');
const { tweaks, actions, gameTweaks } = require('./tweaks.cjs');

let win;
let dataDir;
let gamesFile;

// ---------------------------------------------------------------- helpers

function publicTweak(t, state) {
  return {
    id: t.id,
    category: t.category,
    name: t.name,
    description: t.description,
    impact: t.impact,
    recommended: !!t.recommended,
    restart: !!t.restart,
    laptop: !!t.laptop,
    enabled: !!state,
    backedUp: engine.hasBackup(t.id),
  };
}

function findTweak(id) {
  const t = tweaks.find((x) => x.id === id);
  if (t) return t;
  if (id.startsWith('game:')) {
    for (const g of loadGames()) {
      const gt = gameTweaks(g.path).find((x) => x.id === id);
      if (gt) return gt;
    }
  }
  throw new Error(`Unknown tweak: ${id}`);
}

function loadGames() {
  try {
    return JSON.parse(fs.readFileSync(gamesFile, 'utf8'));
  } catch {
    return [];
  }
}

function saveGames(games) {
  fs.writeFileSync(gamesFile, JSON.stringify(games, null, 2));
}

let lastCpu = os.cpus();
function cpuUsage() {
  const now = os.cpus();
  let idle = 0;
  let total = 0;
  now.forEach((c, i) => {
    const p = lastCpu[i] || c;
    for (const k of Object.keys(c.times)) total += c.times[k] - p.times[k];
    idle += c.times.idle - p.times.idle;
  });
  lastCpu = now;
  return total > 0 ? Math.round(100 * (1 - idle / total)) : 0;
}

function tcpPing(host, port = 443, timeout = 2000) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const sock = net.connect({ host, port });
    const done = (ms) => {
      sock.destroy();
      resolve(ms);
    };
    sock.setTimeout(timeout, () => done(null));
    sock.once('error', () => done(null));
    sock.once('connect', () => done(Number(process.hrtime.bigint() - start) / 1e6));
  });
}

// ---------------------------------------------------------------- IPC

function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, ...args) => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });
}

function registerIpc() {
  handle('system:info', async () => {
    const base = {
      platform: process.platform,
      cpu: os.cpus()[0]?.model?.trim() || 'Unknown CPU',
      threads: os.cpus().length,
      ramGB: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
      hostname: os.hostname(),
    };
    if (process.platform !== 'win32') return { ...base, os: os.type() + ' ' + os.release(), gpu: 'n/a', admin: false };
    const info = await ps.runJson(`
      $os  = Get-CimInstance Win32_OperatingSystem
      $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
      $gpu = (Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join ', '
      $id  = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
      $admin = $id.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
      [pscustomobject]@{
        os = "$($os.Caption) (build $($os.BuildNumber))"
        cpu = $cpu.Name.Trim()
        cores = $cpu.NumberOfCores
        gpu = $gpu
        admin = $admin
      } | ConvertTo-Json -Compress
    `);
    return { ...base, ...info };
  });

  handle('system:stats', async () => ({
    cpu: cpuUsage(),
    ramUsed: Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100),
    ramFreeGB: Math.round((os.freemem() / 1024 ** 3) * 10) / 10,
    uptimeH: Math.round(os.uptime() / 360) / 10,
  }));

  handle('net:ping', async () => {
    const targets = [
      { name: 'Cloudflare', host: '1.1.1.1' },
      { name: 'Google', host: '8.8.8.8' },
      { name: 'Quad9', host: '9.9.9.9' },
    ];
    const results = [];
    for (const t of targets) {
      const samples = [];
      for (let i = 0; i < 5; i++) samples.push(await tcpPing(t.host));
      const ok = samples.filter((s) => s !== null);
      const avg = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
      const jitter =
        ok.length > 1 ? ok.slice(1).reduce((a, s, i) => a + Math.abs(s - ok[i]), 0) / (ok.length - 1) : 0;
      results.push({
        ...t,
        avg: avg === null ? null : Math.round(avg),
        jitter: Math.round(jitter),
        loss: Math.round(((samples.length - ok.length) / samples.length) * 100),
      });
    }
    return results;
  });

  handle('tweaks:list', async () => {
    const states = await engine.getStates(tweaks);
    return tweaks.map((t) => publicTweak(t, states[t.id]));
  });

  handle('tweaks:apply', async (id) => {
    await engine.apply(findTweak(id));
    return true;
  });

  handle('tweaks:revert', async (id) => {
    await engine.revert(findTweak(id));
    return true;
  });

  handle('tweaks:revertAll', async () => {
    const errors = [];
    for (const id of engine.backedUpIds()) {
      try {
        await engine.revert(findTweak(id));
      } catch (e) {
        errors.push(`${id}: ${e.message}`);
      }
    }
    if (errors.length) throw new Error(errors.join('\n'));
    return true;
  });

  handle('actions:list', async () =>
    actions.map(({ id, name, description, confirm }) => ({ id, name, description, confirm }))
  );

  handle('actions:run', async (id) => {
    const a = actions.find((x) => x.id === id);
    if (!a) throw new Error(`Unknown action: ${id}`);
    const out = await ps.run(a.script, { timeout: 300000 });
    return out.split(/\r?\n/).filter(Boolean).pop() || 'Done.';
  });

  handle('games:list', async () => {
    const games = loadGames();
    const all = games.flatMap((g) => gameTweaks(g.path));
    const states = await engine.getStates(all);
    return games.map((g) => ({
      ...g,
      exists: fs.existsSync(g.path),
      tweaks: gameTweaks(g.path).map((t) => ({ id: t.id, kind: t.kind, name: t.name, enabled: !!states[t.id] })),
    }));
  });

  handle('games:add', async () => {
    const res = await dialog.showOpenDialog(win, {
      title: 'Choose a game .exe',
      properties: ['openFile'],
      filters: [{ name: 'Programs', extensions: ['exe'] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const p = res.filePaths[0];
    const games = loadGames();
    if (!games.some((g) => g.path.toLowerCase() === p.toLowerCase())) {
      games.push({ path: p, name: path.basename(p, path.extname(p)), added: Date.now() });
      saveGames(games);
    }
    return p;
  });

  handle('games:remove', async (gamePath) => {
    // Undo any per-game tweaks before forgetting the game.
    for (const t of gameTweaks(gamePath)) {
      if (engine.hasBackup(t.id)) await engine.revert(t);
    }
    saveGames(loadGames().filter((g) => g.path !== gamePath));
    return true;
  });

  handle('games:launch', async (gamePath) => {
    const err = await shell.openPath(gamePath);
    if (err) throw new Error(err);
    return true;
  });

  handle('app:openData', async () => {
    await shell.openPath(dataDir);
    return true;
  });
}

// ---------------------------------------------------------------- window

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 660,
    backgroundColor: '#0b0f17',
    title: 'Shills',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Open external links in the real browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

// The portable build has no installer to request admin rights, so ask for
// them ourselves: relaunch elevated via a UAC prompt. If the user says no,
// carry on without admin (the dashboard then shows "Not running as admin").
function isAdmin() {
  try {
    require('child_process').execFileSync('net', ['session'], { stdio: 'ignore', windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

function relaunchAsAdmin() {
  const { spawnSync } = require('child_process');
  const args = process.argv.slice(1).map((a) => `'${a.replace(/'/g, "''")}'`).join(',');
  const cmd =
    `Start-Process -FilePath '${process.execPath.replace(/'/g, "''")}' -Verb RunAs` +
    (args ? ` -ArgumentList ${args}` : '');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true });
  return r.status === 0;
}

if (process.platform === 'win32' && app.isPackaged && !process.argv.includes('--no-elevate') && !isAdmin()) {
  if (relaunchAsAdmin()) {
    app.exit(0);
    return;
  }
}

app.whenReady().then(() => {
  dataDir = app.getPath('userData');
  gamesFile = path.join(dataDir, 'games.json');
  ps.init(path.join(dataDir, 'scripts'));
  engine.init(dataDir);
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
