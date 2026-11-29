# FrameFree

A **free, open-source PC gaming optimizer for Windows**. Boost FPS, cut input lag and steady your ping with one click. No licence and no subscription.

Built with Electron + React. Under the hood it applies standard, documented Windows settings through PowerShell, and **every change is backed up and can be undone**.

## Features

| Page | What it does |
| --- | --- |
| **Dashboard** | Boost score, one-click **Boost All** (makes a restore point first), live CPU/RAM usage, PC specs |
| **Optimize** | 12 toggleable tweaks across *FPS & Performance* and *Input latency* (plus the network tweaks) |
| **Network** | Ping/jitter/packet-loss test, Flush DNS, Nagle and network-throttling tweaks |
| **Games & Apps** | Add any game `.exe` and give it: high-performance GPU, high CPU priority, no fullscreen optimizations. Launch from the app |
| **Cleanup** | Restore point, clean temp files, empty Recycle Bin, flush DNS, free up RAM |
| **Settings** | **Revert all changes** in one click, open the backup folder |

### Tweaks included

- **FPS:** Ultimate/High Performance power plan · Game Mode · disable Game DVR · game scheduling priority · performance visual effects · stop background apps · hardware-accelerated GPU scheduling · disable power throttling · disable fullscreen optimizations
- **Latency:** disable mouse acceleration · fastest keyboard repeat · foreground app boost (`Win32PrioritySeparation`)
- **Network:** disable network throttling · disable Nagle's algorithm

Tweaks marked **Recommended** are the ones *Boost All* applies. The others are opt-in.

## How undo works

Before a tweak changes anything, FrameFree reads the current value of every registry setting it touches, or notes that the setting didn't exist, and saves it to `%APPDATA%\FrameFree\backups.json`. Turning the tweak off writes those exact originals back, or deletes values that didn't exist before. The power-plan tweak remembers which plan you were on. *Boost All* also creates a Windows System Restore point first.

## Run it (on Windows)

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
```

Development mode with hot reload. Run this from a terminal opened **as Administrator**, because many tweaks write to `HKLM`:

```bash
npm run dev
```

Build an installer (`release/FrameFree Setup x.y.z.exe`). The installed app asks for admin rights automatically:

```bash
npm run dist
```

### Demo mode

`npm run dev:web` opens the UI in a normal browser with a simulated backend. Nothing on your PC is changed. It's handy for working on the design on any OS.

## Project layout

```
electron/
  main.cjs        window + IPC handlers (system info, ping, tweaks, games, cleanup)
  preload.cjs     safe bridge exposed to the UI as window.framefree
  engine.cjs      apply / revert / state-check + backups
  powershell.cjs  runs PowerShell scripts, registry helper functions
  tweaks.cjs      the tweak, action and per-game tweak catalogue  <- add tweaks here
src/
  api.js          talks to the bridge (or the demo backend)
  App.jsx         layout, navigation, toasts
  pages/          Dashboard, Optimize, Network, Games, Cleanup, Settings
  components/     Toggle, TweakCard, Ring, Meter, Modal…
```

### Adding a tweak

Most tweaks are just registry values. Add an entry to `electron/tweaks.cjs` and the UI, state detection and undo all work automatically:

```js
{
  id: 'my-tweak',
  category: 'fps',              // fps | latency | network
  name: 'My tweak',
  description: 'What it does, in plain English.',
  impact: 'medium',             // high | medium | low
  recommended: false,           // include in Boost All?
  restart: false,               // needs restart / sign-out?
  type: 'registry',
  registry: [
    { path: 'HKCU:\\Software\\Example', name: 'Value', type: 'DWord', value: 1 },
  ],
},
```

For anything that isn't a registry value, use `type: 'script'` with `check`, `apply` and `revert` PowerShell snippets. See `power-plan` and `nagle` for examples. Also add the tweak to the demo list in `src/api.js` if you want it to show in demo mode.

## Honest notes

- FPS gains depend heavily on the PC. A clean, well-configured Windows install may see little change. A cluttered one, a laptop on a power-saving plan, or a PC with Game DVR recording in the background often improves noticeably. Measure before and after in the games you actually play.
- FrameFree does not overclock, install drivers, or touch game files or anti-cheat.
- Use at your own risk. That's why the restore point and undo exist.

FrameFree is an independent project and is not affiliated with any other optimizer.

## License

MIT
