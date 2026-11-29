// Tweak catalogue.
//
// Two kinds of tweak:
//  - registry: a list of values to set. The engine backs up whatever was there
//    before (or notes that it was missing) and restores exactly that on revert.
//  - script:   custom PowerShell with check / apply / revert. `apply` may print a
//    backup string, which is handed back to `revert` as $Backup.
//
// Flags: recommended  -> included in "Boost All"
//        restart      -> needs a restart / sign-out to take full effect
//        laptop       -> can cost battery life on laptops

const HKCU = 'HKCU:\\';
const HKLM = 'HKLM:\\';

const MM = HKLM + 'SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile';
const IFACES = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces';

const tweaks = [
  // ---------------------------------------------------------------- FPS
  {
    id: 'power-plan',
    category: 'fps',
    name: 'High-performance power plan',
    description:
      'Switches to the Ultimate Performance plan (or High Performance if unavailable) so your CPU stops down-clocking mid-game.',
    impact: 'high',
    recommended: true,
    laptop: true,
    type: 'script',
    check: `
      $a = (powercfg /getactivescheme) | Out-String
      [bool]($a -match '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c|e9a42b02-d5df-448d-aa00-03f14749eb61|Ultimate Performance|High performance')
    `,
    apply: `
      $cur = ((powercfg /getactivescheme) | Out-String) -replace '(?s).*?([0-9a-fA-F]{8}-[0-9a-fA-F-]{27}).*','$1'
      $list = (powercfg /list) | Out-String
      $guid = $null
      if ($list -match '([0-9a-fA-F]{8}-[0-9a-fA-F-]{27})\\s+\\(Ultimate Performance\\)') { $guid = $Matches[1] }
      if (-not $guid) {
        $dup = cmd /c "powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61 2>nul"
        if ($LASTEXITCODE -eq 0 -and (($dup | Out-String) -match '([0-9a-fA-F]{8}-[0-9a-fA-F-]{27})')) { $guid = $Matches[1] }
      }
      if (-not $guid) { $guid = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c' }
      cmd /c "powercfg /setactive $guid"
      if ($LASTEXITCODE -ne 0) { throw 'Windows refused to switch power plan (some laptops hide performance plans).' }
      Write-Output $cur.Trim()
    `,
    revert: `
      $target = if ($Backup) { $Backup } else { '381b4222-f694-41f0-9685-ff5bb260df2e' }
      cmd /c "powercfg /setactive $target"
    `,
  },
  {
    id: 'game-mode',
    category: 'fps',
    name: 'Enable Windows Game Mode',
    description: 'Tells Windows to prioritise the game you are playing and pause background updates while gaming.',
    impact: 'medium',
    recommended: true,
    type: 'registry',
    registry: [
      { path: HKCU + 'Software\\Microsoft\\GameBar', name: 'AutoGameModeEnabled', type: 'DWord', value: 1 },
      { path: HKCU + 'Software\\Microsoft\\GameBar', name: 'AllowAutoGameMode', type: 'DWord', value: 1 },
    ],
  },
  {
    id: 'game-dvr',
    category: 'fps',
    name: 'Disable Xbox Game DVR recording',
    description: 'Stops Windows from recording gameplay in the background, which costs FPS on many PCs.',
    impact: 'high',
    recommended: true,
    type: 'registry',
    registry: [
      { path: HKCU + 'System\\GameConfigStore', name: 'GameDVR_Enabled', type: 'DWord', value: 0 },
      { path: HKCU + 'Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', name: 'AppCaptureEnabled', type: 'DWord', value: 0 },
    ],
  },
  {
    id: 'mm-games',
    category: 'fps',
    name: 'Prioritise games in the scheduler',
    description:
      'Raises the GPU and CPU priority Windows gives to games and lowers the CPU share reserved for background tasks.',
    impact: 'medium',
    recommended: true,
    type: 'registry',
    registry: [
      { path: MM, name: 'SystemResponsiveness', type: 'DWord', value: 10 },
      { path: MM + '\\Tasks\\Games', name: 'GPU Priority', type: 'DWord', value: 8 },
      { path: MM + '\\Tasks\\Games', name: 'Priority', type: 'DWord', value: 6 },
      { path: MM + '\\Tasks\\Games', name: 'Scheduling Category', type: 'String', value: 'High' },
      { path: MM + '\\Tasks\\Games', name: 'SFIO Priority', type: 'String', value: 'High' },
    ],
  },
  {
    id: 'visual-effects',
    category: 'fps',
    name: 'Performance visual effects',
    description: 'Turns off Windows animations and fancy effects and removes the menu delay. Frees up a little GPU/CPU.',
    impact: 'low',
    recommended: true,
    restart: true,
    type: 'registry',
    registry: [
      { path: HKCU + 'Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects', name: 'VisualFXSetting', type: 'DWord', value: 2 },
      { path: HKCU + 'Control Panel\\Desktop', name: 'MenuShowDelay', type: 'String', value: '0' },
    ],
  },
  {
    id: 'background-apps',
    category: 'fps',
    name: 'Stop background Store apps',
    description: 'Prevents Microsoft Store apps from running in the background and eating RAM and CPU.',
    impact: 'medium',
    recommended: true,
    type: 'registry',
    registry: [
      { path: HKCU + 'Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications', name: 'GlobalUserDisabled', type: 'DWord', value: 1 },
    ],
  },
  {
    id: 'hags',
    category: 'fps',
    name: 'Hardware-accelerated GPU scheduling',
    description:
      'Lets your GPU manage its own memory scheduling. Helps on most modern NVIDIA/AMD cards; turn off again if you see stutter.',
    impact: 'medium',
    restart: true,
    type: 'registry',
    registry: [
      { path: HKLM + 'SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', name: 'HwSchMode', type: 'DWord', value: 2 },
    ],
  },
  {
    id: 'power-throttling',
    category: 'fps',
    name: 'Disable power throttling',
    description: 'Stops Windows from slowing down apps it thinks are in the background. Uses more battery on laptops.',
    impact: 'low',
    laptop: true,
    restart: true,
    type: 'registry',
    registry: [
      { path: HKLM + 'SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling', name: 'PowerThrottlingOff', type: 'DWord', value: 1 },
    ],
  },
  {
    id: 'fso',
    category: 'fps',
    name: 'Disable fullscreen optimizations (global)',
    description:
      'Forces true exclusive fullscreen in older DirectX games. Can reduce input lag, but may break alt-tab in some games.',
    impact: 'low',
    type: 'registry',
    registry: [
      { path: HKCU + 'System\\GameConfigStore', name: 'GameDVR_FSEBehaviorMode', type: 'DWord', value: 2 },
      { path: HKCU + 'System\\GameConfigStore', name: 'GameDVR_FSEBehavior', type: 'DWord', value: 2 },
      { path: HKCU + 'System\\GameConfigStore', name: 'GameDVR_HonorUserFSEBehaviorMode', type: 'DWord', value: 1 },
      { path: HKCU + 'System\\GameConfigStore', name: 'GameDVR_DXGIHonorFSEWindowsCompatible', type: 'DWord', value: 1 },
    ],
  },

  // ---------------------------------------------------------------- Latency
  {
    id: 'mouse-accel',
    category: 'latency',
    name: 'Disable mouse acceleration',
    description: 'Turns off "Enhance pointer precision" so your aim is 1:1 with your hand movement.',
    impact: 'high',
    type: 'registry',
    registry: [
      { path: HKCU + 'Control Panel\\Mouse', name: 'MouseSpeed', type: 'String', value: '0' },
      { path: HKCU + 'Control Panel\\Mouse', name: 'MouseThreshold1', type: 'String', value: '0' },
      { path: HKCU + 'Control Panel\\Mouse', name: 'MouseThreshold2', type: 'String', value: '0' },
    ],
    restart: true,
  },
  {
    id: 'keyboard',
    category: 'latency',
    name: 'Fastest keyboard repeat',
    description: 'Shortest key-repeat delay and fastest repeat rate.',
    impact: 'low',
    restart: true,
    type: 'registry',
    registry: [
      { path: HKCU + 'Control Panel\\Keyboard', name: 'KeyboardDelay', type: 'String', value: '0' },
      { path: HKCU + 'Control Panel\\Keyboard', name: 'KeyboardSpeed', type: 'String', value: '31' },
    ],
  },
  {
    id: 'priority-separation',
    category: 'latency',
    name: 'Foreground app boost',
    description: 'Gives the window you are using (your game) shorter, higher-priority CPU time slices for snappier input.',
    impact: 'medium',
    recommended: true,
    type: 'registry',
    registry: [
      { path: HKLM + 'SYSTEM\\CurrentControlSet\\Control\\PriorityControl', name: 'Win32PrioritySeparation', type: 'DWord', value: 38 },
    ],
  },

  // ---------------------------------------------------------------- Network
  {
    id: 'network-throttling',
    category: 'network',
    name: 'Disable network throttling',
    description: 'Removes the Windows limit on network packet processing while media/games are running.',
    impact: 'medium',
    recommended: true,
    type: 'registry',
    registry: [
      // -1 == 0xFFFFFFFF as a DWORD
      { path: MM, name: 'NetworkThrottlingIndex', type: 'DWord', value: -1 },
    ],
  },
  {
    id: 'nagle',
    category: 'network',
    name: "Disable Nagle's algorithm",
    description:
      'Sends small game packets immediately instead of batching them. Can lower ping in older online games.',
    impact: 'medium',
    recommended: true,
    type: 'script',
    check: `
      $ifs = Get-ChildItem -LiteralPath '${IFACES}' | Where-Object {
        $p = Get-ItemProperty -LiteralPath $_.PSPath
        ($p.DhcpIPAddress -and $p.DhcpIPAddress -ne '0.0.0.0') -or ($p.IPAddress -and ($p.IPAddress | Where-Object { $_ -ne '0.0.0.0' }))
      }
      if (-not $ifs) { return $false }
      foreach ($i in $ifs) {
        $p = Get-ItemProperty -LiteralPath $i.PSPath
        if ($p.TcpAckFrequency -ne 1 -or $p.TCPNoDelay -ne 1) { return $false }
      }
      $true
    `,
    apply: `
      Get-ChildItem -LiteralPath '${IFACES}' | ForEach-Object {
        Set-RegVal $_.PSPath 'TcpAckFrequency' 'DWord' 1
        Set-RegVal $_.PSPath 'TCPNoDelay' 'DWord' 1
      }
    `,
    revert: `
      Get-ChildItem -LiteralPath '${IFACES}' | ForEach-Object {
        Remove-RegVal $_.PSPath 'TcpAckFrequency'
        Remove-RegVal $_.PSPath 'TCPNoDelay'
      }
    `,
  },
];

// One-shot actions (not toggles).
const actions = [
  {
    id: 'restore-point',
    name: 'Create restore point',
    description: 'Saves a Windows System Restore point so you can roll back everything if anything goes wrong.',
    script: `
      try { Enable-ComputerRestore -Drive "$env:SystemDrive\\" } catch {}
      Checkpoint-Computer -Description 'FrameFree' -RestorePointType 'MODIFY_SETTINGS'
      'Restore point created (Windows allows one every 24 hours, extra requests are skipped).'
    `,
  },
  {
    id: 'clean-temp',
    name: 'Clean temporary files',
    description: 'Deletes temp files, crash dumps and web cache that Windows and apps leave behind.',
    script: `
      $paths = @($env:TEMP, "$env:WINDIR\\Temp", "$env:LOCALAPPDATA\\CrashDumps", "$env:LOCALAPPDATA\\Microsoft\\Windows\\INetCache")
      $freed = 0
      foreach ($p in $paths) {
        if (-not (Test-Path -LiteralPath $p)) { continue }
        Get-ChildItem -LiteralPath $p -Recurse -Force -File -ErrorAction SilentlyContinue | ForEach-Object {
          $s = $_.Length
          try { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction Stop; $freed += $s } catch {}
        }
        Get-ChildItem -LiteralPath $p -Directory -Force -ErrorAction SilentlyContinue | ForEach-Object {
          Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue
        }
      }
      "Freed $([math]::Round($freed / 1MB, 1)) MB of temporary files."
    `,
  },
  {
    id: 'recycle-bin',
    name: 'Empty Recycle Bin',
    description: 'Permanently deletes everything in the Recycle Bin.',
    confirm: 'This permanently deletes everything in your Recycle Bin. Continue?',
    script: `
      Clear-RecycleBin -Force -ErrorAction SilentlyContinue
      'Recycle Bin emptied.'
    `,
  },
  {
    id: 'flush-dns',
    name: 'Flush DNS cache',
    description: 'Clears cached DNS lookups. Fixes some "can\'t connect to server" problems.',
    script: `
      ipconfig /flushdns | Out-Null
      'DNS cache flushed.'
    `,
  },
  {
    id: 'standby-list',
    name: 'Free up RAM',
    description: 'Asks Windows to trim the memory of running apps so your game has more free RAM.',
    script: `
      Add-Type -Namespace FF -Name Mem -MemberDefinition '[DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr hProcess);'
      $before = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
      Get-Process | ForEach-Object { try { [FF.Mem]::EmptyWorkingSet($_.Handle) | Out-Null } catch {} }
      Start-Sleep -Milliseconds 500
      $after = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
      "Freed about $([math]::Max(0, [math]::Round(($after - $before) / 1KB))) MB of RAM."
    `,
  },
];

// Per-game tweaks, generated for each .exe the user adds.
function gameTweaks(exePath) {
  const exeName = exePath.split('\\').pop();
  return [
    {
      id: `game:${exePath}:gpu`,
      kind: 'gpu',
      name: 'Use high-performance GPU',
      type: 'registry',
      registry: [
        { path: HKCU + 'Software\\Microsoft\\DirectX\\UserGpuPreferences', name: exePath, type: 'String', value: 'GpuPreference=2;' },
      ],
    },
    {
      id: `game:${exePath}:priority`,
      kind: 'priority',
      name: 'High CPU priority',
      type: 'registry',
      registry: [
        {
          path: HKLM + `SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options\\${exeName}\\PerfOptions`,
          name: 'CpuPriorityClass',
          type: 'DWord',
          value: 3,
        },
      ],
    },
    {
      id: `game:${exePath}:fso`,
      kind: 'fso',
      name: 'Disable fullscreen optimizations',
      type: 'registry',
      registry: [
        { path: HKCU + 'Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers', name: exePath, type: 'String', value: '~ DISABLEDXMAXIMIZEDWINDOWEDMODE' },
      ],
    },
  ];
}

module.exports = { tweaks, actions, gameTweaks };
