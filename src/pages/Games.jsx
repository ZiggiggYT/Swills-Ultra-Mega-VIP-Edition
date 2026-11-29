import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { PageHeader, Toggle } from '../components/ui.jsx';

export default function Games({ toast, busy, setBusyId }) {
  const [games, setGames] = useState(null);

  const load = useCallback(async () => {
    try {
      setGames(await api.listGames());
    } catch (e) {
      toast(e.message, 'bad');
      setGames([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function add() {
    try {
      const p = await api.addGame();
      if (p) {
        toast('Game added');
        load();
      }
    } catch (e) {
      toast(e.message, 'bad');
    }
  }

  async function toggle(t, on) {
    setBusyId(t.id, true);
    try {
      await (on ? api.applyTweak(t.id) : api.revertTweak(t.id));
    } catch (e) {
      toast(e.message, 'bad');
    } finally {
      setBusyId(t.id, false);
      load();
    }
  }

  async function remove(g) {
    try {
      await api.removeGame(g.path);
      toast(`Removed ${g.name} and undid its tweaks`);
      load();
    } catch (e) {
      toast(e.message, 'bad');
    }
  }

  async function launch(g) {
    try {
      await api.launchGame(g.path);
    } catch (e) {
      toast(e.message, 'bad');
    }
  }

  return (
    <>
      <PageHeader title="Games & Apps" subtitle="Add your games to give each one its own boost: best GPU, high CPU priority and true fullscreen.">
        <button className="btn primary" onClick={add}>
          + Add game
        </button>
      </PageHeader>

      {games === null ? (
        <p className="muted">Loading…</p>
      ) : games.length === 0 ? (
        <div className="card empty">
          <div className="empty-icon">🎮</div>
          <h3>No games added yet</h3>
          <p className="muted">Click “Add game” and choose your game's .exe (for example Minecraft's javaw.exe, FortniteClient-Win64-Shipping.exe or VALORANT.exe).</p>
          <button className="btn primary" onClick={add}>
            + Add your first game
          </button>
        </div>
      ) : (
        <div className="stack">
          {games.map((g) => (
            <div key={g.path} className="card game">
              <div className="game-head">
                <div className="game-icon">{g.name.slice(0, 1).toUpperCase()}</div>
                <div className="game-name">
                  <h3>{g.name}</h3>
                  <small className="muted" title={g.path}>
                    {g.exists === false ? '⚠ File not found: ' : ''}
                    {g.path}
                  </small>
                </div>
                <div className="row">
                  <button className="btn ghost" onClick={() => launch(g)}>
                    ▶ Launch
                  </button>
                  <button className="btn ghost danger" onClick={() => remove(g)}>
                    Remove
                  </button>
                </div>
              </div>
              <div className="game-tweaks">
                {g.tweaks.map((t) => (
                  <label key={t.id} className="game-tweak">
                    <span>{t.name}</span>
                    <Toggle on={t.enabled} busy={busy.has(t.id)} label={`${t.name} for ${g.name}`} onChange={(v) => toggle(t, v)} />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
