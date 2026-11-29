// Thin wrapper around the Electron bridge. When the UI is opened in a normal
// browser (npm run dev:web) there is no bridge, so a simulated "demo mode"
// backend is used instead and nothing on the PC is touched.

const bridge = typeof window !== 'undefined' ? window.framefree : undefined;
export const isDemo = !bridge;

function unwrap(promise) {
  return promise.then((r) => {
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });
}

// ---------------------------------------------------------------- demo backend

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const demoTweaks = [
  ['power-plan', 'fps', 'High-performance power plan', 'Switches to the Ultimate Performance plan (or High Performance if unavailable) so your CPU stops down-clocking mid-game.', 'high', { recommended: 1, laptop: 1 }],
  ['game-mode', 'fps', 'Enable Windows Game Mode', 'Tells Windows to prioritise the game you are playing and pause background updates while gaming.', 'medium', { recommended: 1 }],
  ['game-dvr', 'fps', 'Disable Xbox Game DVR recording', 'Stops Windows from recording gameplay in the background, which costs FPS on many PCs.', 'high', { recommended: 1 }],
  ['mm-games', 'fps', 'Prioritise games in the scheduler', 'Raises the GPU and CPU priority Windows gives to games and lowers the CPU share reserved for background tasks.', 'medium', { recommended: 1 }],
  ['visual-effects', 'fps', 'Performance visual effects', 'Turns off Windows animations and fancy effects and removes the menu delay. Frees up a little GPU/CPU.', 'low', { recommended: 1, restart: 1 }],
  ['background-apps', 'fps', 'Stop background Store apps', 'Prevents Microsoft Store apps from running in the background and eating RAM and CPU.', 'medium', { recommended: 1 }],
  ['hags', 'fps', 'Hardware-accelerated GPU scheduling', 'Lets your GPU manage its own memory scheduling. Helps on most modern NVIDIA/AMD cards; turn off again if you see stutter.', 'medium', { restart: 1 }],
  ['power-throttling', 'fps', 'Disable power throttling', 'Stops Windows from slowing down apps it thinks are in the background. Uses more battery on laptops.', 'low', { laptop: 1, restart: 1 }],
  ['fso', 'fps', 'Disable fullscreen optimizations (global)', 'Forces true exclusive fullscreen in older DirectX games. Can reduce input lag, but may break alt-tab in some games.', 'low', {}],
  ['mouse-accel', 'latency', 'Disable mouse acceleration', 'Turns off "Enhance pointer precision" so your aim is 1:1 with your hand movement.', 'high', { restart: 1 }],
  ['keyboard', 'latency', 'Fastest keyboard repeat', 'Shortest key-repeat delay and fastest repeat rate.', 'low', { restart: 1 }],
  ['priority-separation', 'latency', 'Foreground app boost', 'Gives the window you are using (your game) shorter, higher-priority CPU time slices for snappier input.', 'medium', { recommended: 1 }],
  ['network-throttling', 'network', 'Disable network throttling', 'Removes the Windows limit on network packet processing while media/games are running.', 'medium', { recommended: 1 }],
  ['nagle', 'network', "Disable Nagle's algorithm", 'Sends small game packets immediately instead of batching them. Can lower ping in older online games.', 'medium', { recommended: 1 }],
].map(([id, category, name, description, impact, f]) => ({
  id, category, name, description, impact,
  recommended: !!f.recommended, restart: !!f.restart, laptop: !!f.laptop,
  enabled: false, backedUp: false,
}));

const demoActions = [
  { id: 'restore-point', name: 'Create restore point', description: 'Saves a Windows System Restore point so you can roll back everything if anything goes wrong.' },
  { id: 'clean-temp', name: 'Clean temporary files', description: 'Deletes temp files, crash dumps and web cache that Windows and apps leave behind.' },
  { id: 'recycle-bin', name: 'Empty Recycle Bin', description: 'Permanently deletes everything in the Recycle Bin.', confirm: 'This permanently deletes everything in your Recycle Bin. Continue?' },
  { id: 'flush-dns', name: 'Flush DNS cache', description: 'Clears cached DNS lookups. Fixes some "can\'t connect to server" problems.' },
  { id: 'standby-list', name: 'Free up RAM', description: 'Asks Windows to trim the memory of running apps so your game has more free RAM.' },
];

let demoGames = [];

const demo = {
  systemInfo: async () => ({
    platform: 'demo', os: 'Demo mode (browser)', cpu: 'Demo CPU 8-Core', cores: 8, threads: 16,
    gpu: 'Demo GPU', ramGB: 16, admin: false, hostname: 'demo',
  }),
  systemStats: async () => ({
    cpu: Math.round(15 + Math.random() * 25),
    ramUsed: Math.round(45 + Math.random() * 10),
    ramFreeGB: 7.2, uptimeH: 3.4,
  }),
  ping: async () => {
    await wait(900);
    return ['Cloudflare', 'Google', 'Quad9'].map((name, i) => ({
      name, host: ['1.1.1.1', '8.8.8.8', '9.9.9.9'][i],
      avg: Math.round(12 + Math.random() * 20), jitter: Math.round(Math.random() * 4), loss: 0,
    }));
  },
  listTweaks: async () => demoTweaks.map((t) => ({ ...t })),
  applyTweak: async (id) => { await wait(250); Object.assign(demoTweaks.find((t) => t.id === id), { enabled: true, backedUp: true }); return true; },
  revertTweak: async (id) => { await wait(250); Object.assign(demoTweaks.find((t) => t.id === id), { enabled: false, backedUp: false }); return true; },
  revertAll: async () => { await wait(400); demoTweaks.forEach((t) => Object.assign(t, { enabled: false, backedUp: false })); return true; },
  listActions: async () => demoActions,
  runAction: async (id) => {
    await wait(800);
    return {
      'restore-point': 'Restore point created (demo).',
      'clean-temp': `Freed ${(200 + Math.random() * 800).toFixed(1)} MB of temporary files (demo).`,
      'recycle-bin': 'Recycle Bin emptied (demo).',
      'flush-dns': 'DNS cache flushed (demo).',
      'standby-list': `Freed about ${Math.round(300 + Math.random() * 900)} MB of RAM (demo).`,
    }[id];
  },
  listGames: async () => demoGames.map((g) => ({ ...g, tweaks: g.tweaks.map((t) => ({ ...t })) })),
  addGame: async () => {
    const n = ['Minecraft', 'Fortnite', 'Valorant', 'CS2'][demoGames.length % 4];
    const p = `C:\\Games\\${n}\\${n}.exe`;
    demoGames.push({
      path: p, name: n, exists: true,
      tweaks: [['gpu', 'Use high-performance GPU'], ['priority', 'High CPU priority'], ['fso', 'Disable fullscreen optimizations']]
        .map(([kind, name]) => ({ id: `game:${p}:${kind}`, kind, name, enabled: false })),
    });
    return p;
  },
  removeGame: async (p) => { demoGames = demoGames.filter((g) => g.path !== p); return true; },
  launchGame: async () => { throw new Error('Launching games is not available in demo mode.'); },
  openData: async () => { throw new Error('Not available in demo mode.'); },
};

// Game tweaks share apply/revert with system tweaks; route demo ones here.
const demoApply = demo.applyTweak;
const demoRevert = demo.revertTweak;
const setGameTweak = (id, on) => {
  for (const g of demoGames) for (const t of g.tweaks) if (t.id === id) t.enabled = on;
};
demo.applyTweak = async (id) => (id.startsWith('game:') ? (await wait(200), setGameTweak(id, true), true) : demoApply(id));
demo.revertTweak = async (id) => (id.startsWith('game:') ? (await wait(200), setGameTweak(id, false), true) : demoRevert(id));

// ---------------------------------------------------------------- export

const names = Object.keys(demo);
export const api = Object.fromEntries(
  names.map((n) => [n, bridge ? (...a) => unwrap(bridge[n](...a)) : demo[n]])
);
