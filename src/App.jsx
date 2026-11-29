import React, { useCallback, useEffect, useState } from 'react';
import { api, isDemo } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Optimize from './pages/Optimize.jsx';
import Network from './pages/Network.jsx';
import Games from './pages/Games.jsx';
import Cleanup from './pages/Cleanup.jsx';
import Settings from './pages/Settings.jsx';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '◉' },
  { id: 'optimize', label: 'Optimize', icon: '⚡' },
  { id: 'network', label: 'Network', icon: '⇅' },
  { id: 'games', label: 'Games & Apps', icon: '🎮' },
  { id: 'cleanup', label: 'Cleanup', icon: '✦' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [tweaks, setTweaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(() => new Set());
  const [toasts, setToasts] = useState([]);
  const [info, setInfo] = useState(null);

  const toast = useCallback((text, tone = 'good') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'bad' ? 7000 : 3500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setTweaks(await api.listTweaks());
      setLoadError(null);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    api.systemInfo().then(setInfo).catch((e) => toast(e.message, 'bad'));
  }, [refresh, toast]);

  const setBusyId = (id, on) =>
    setBusy((s) => {
      const n = new Set(s);
      on ? n.add(id) : n.delete(id);
      return n;
    });

  const toggleTweak = useCallback(
    async (tweak, on) => {
      setBusyId(tweak.id, true);
      try {
        await (on ? api.applyTweak(tweak.id) : api.revertTweak(tweak.id));
        toast(`${on ? 'Applied' : 'Reverted'}: ${tweak.name}${on && tweak.restart ? ' (restart to finish)' : ''}`);
      } catch (e) {
        toast(`${tweak.name}: ${e.message}`, 'bad');
      } finally {
        setBusyId(tweak.id, false);
        refresh();
      }
    },
    [refresh, toast]
  );

  const ctx = { tweaks, loading, loadError, busy, toggleTweak, refresh, toast, info, setPage, setBusyId };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">FF</div>
          <div>
            <strong>FrameFree</strong>
            <span>Free PC optimizer</span>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={page === n.id ? 'active' : ''} onClick={() => setPage(n.id)}>
              <span className="nav-icon" aria-hidden>
                {n.icon}
              </span>
              {n.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          {isDemo ? (
            <span className="pill warn">Demo mode: nothing is changed</span>
          ) : info && !info.admin ? (
            <span className="pill bad">Not running as admin</span>
          ) : (
            <span className="pill good">100% free · open source</span>
          )}
        </div>
      </aside>

      <main className="content">
        {page === 'dashboard' && <Dashboard {...ctx} />}
        {page === 'optimize' && <Optimize {...ctx} />}
        {page === 'network' && <Network {...ctx} />}
        {page === 'games' && <Games {...ctx} />}
        {page === 'cleanup' && <Cleanup {...ctx} />}
        {page === 'settings' && <Settings {...ctx} />}
      </main>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
