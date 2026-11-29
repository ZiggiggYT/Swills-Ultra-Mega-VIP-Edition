import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Meter, Modal, PageHeader, Ring } from '../components/ui.jsx';

export default function Dashboard({ tweaks, loading, loadError, refresh, toast, info, setPage }) {
  const [stats, setStats] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [boosting, setBoosting] = useState(null); // { done, total, current }

  useEffect(() => {
    let alive = true;
    const tick = () => api.systemStats().then((s) => alive && setStats(s)).catch(() => {});
    tick();
    const t = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const enabled = tweaks.filter((t) => t.enabled).length;
  const score = tweaks.length ? Math.round((enabled / tweaks.length) * 100) : 0;
  const recommended = tweaks.filter((t) => t.recommended);
  const pending = recommended.filter((t) => !t.enabled);

  async function boostAll() {
    setConfirm(false);
    const total = pending.length + 1;
    setBoosting({ done: 0, total, current: 'Creating restore point…' });
    try {
      await api.runAction('restore-point');
    } catch (e) {
      toast(`Restore point skipped: ${e.message}`, 'warn');
    }
    let ok = 0;
    const failed = [];
    for (let i = 0; i < pending.length; i++) {
      const t = pending[i];
      setBoosting({ done: i + 1, total, current: t.name });
      try {
        await api.applyTweak(t.id);
        ok++;
      } catch (e) {
        failed.push(t.name);
      }
    }
    setBoosting(null);
    await refresh();
    if (failed.length) toast(`Applied ${ok} tweaks. Failed: ${failed.join(', ')}`, 'bad');
    else toast(`Boost complete! Applied ${ok} tweaks. Restart your PC to finish.`);
  }

  const status = [
    { label: 'Windows', ok: info?.platform === 'win32', text: info?.platform === 'win32' ? 'Supported' : 'Not Windows' },
    { label: 'Admin rights', ok: !!info?.admin, text: info?.admin ? 'Yes' : 'No' },
    { label: 'Tweaks active', ok: enabled > 0, text: `${enabled} / ${tweaks.length}` },
    { label: 'Price', ok: true, text: 'Free forever' },
  ];

  return (
    <>
      <PageHeader title="Welcome back, Player" subtitle="Boost FPS, cut input lag and smooth out your connection. Free, no licence needed." />

      {loadError && <div className="alert bad">Couldn't read your current settings: {loadError}</div>}

      <section className="hero card">
        <Ring value={score} label="Boost score" sub="optimized" />
        <div className="hero-text">
          <h2>{!loading && !pending.length ? 'Your PC is boosted 🚀' : 'Ready to boost your PC?'}</h2>
          <p>
            {loading
              ? 'Checking your current Windows settings…'
              : pending.length
                ? `${pending.length} recommended tweak${pending.length === 1 ? '' : 's'} can still be applied. Every change is backed up and can be undone in one click.`
                : 'All recommended tweaks are active. Check Optimize for extra tweaks or add your games.'}
          </p>
          <div className="row">
            <button className="btn primary big" disabled={loading || !!boosting || !pending.length} onClick={() => setConfirm(true)}>
              {boosting ? `Boosting… ${boosting.done}/${boosting.total}` : '⚡ Boost All'}
            </button>
            <button className="btn ghost" onClick={() => setPage('optimize')}>
              Choose tweaks
            </button>
          </div>
          {boosting && (
            <div className="progress">
              <div className="progress-fill" style={{ width: `${(boosting.done / boosting.total) * 100}%` }} />
              <small>{boosting.current}</small>
            </div>
          )}
        </div>
      </section>

      <section className="grid-4">
        {status.map((s) => (
          <div key={s.label} className="card stat">
            <span className={`dot ${s.ok ? 'good' : 'bad'}`} />
            <div>
              <small>{s.label}</small>
              <strong>{s.text}</strong>
            </div>
          </div>
        ))}
      </section>

      <section className="grid-2">
        <div className="card">
          <h3 className="card-title">Live usage</h3>
          {stats ? (
            <>
              <Meter label="CPU" value={stats.cpu} />
              <Meter label="RAM" value={stats.ramUsed} detail={`${stats.ramFreeGB} GB free`} />
              <small className="muted">Uptime: {stats.uptimeH} h</small>
            </>
          ) : (
            <p className="muted">Loading…</p>
          )}
        </div>
        <div className="card">
          <h3 className="card-title">Your PC</h3>
          {info ? (
            <dl className="specs">
              <dt>OS</dt>
              <dd>{info.os}</dd>
              <dt>CPU</dt>
              <dd>
                {info.cpu} {info.cores ? `· ${info.cores} cores` : ''} · {info.threads} threads
              </dd>
              <dt>GPU</dt>
              <dd>{info.gpu}</dd>
              <dt>RAM</dt>
              <dd>{info.ramGB} GB</dd>
            </dl>
          ) : (
            <p className="muted">Loading…</p>
          )}
        </div>
      </section>

      {confirm && (
        <Modal
          title="Boost All"
          onClose={() => setConfirm(false)}
          actions={
            <>
              <button className="btn ghost" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button className="btn primary" onClick={boostAll}>
                Boost now
              </button>
            </>
          }
        >
          <p>FrameFree will create a Windows restore point, then apply these {pending.length} recommended tweaks:</p>
          <ul className="checklist">
            {pending.map((t) => (
              <li key={t.id}>{t.name}</li>
            ))}
          </ul>
          <p className="muted">You can undo any of them on the Optimize page, or all of them at once in Settings.</p>
        </Modal>
      )}
    </>
  );
}
