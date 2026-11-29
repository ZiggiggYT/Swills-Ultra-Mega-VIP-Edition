import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Modal, PageHeader } from '../components/ui.jsx';

const ICONS = { 'restore-point': '🛟', 'clean-temp': '🧹', 'recycle-bin': '🗑', 'flush-dns': '🌐', 'standby-list': '🧠' };

export default function Cleanup({ toast }) {
  const [actions, setActions] = useState([]);
  const [running, setRunning] = useState(null);
  const [results, setResults] = useState({});
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    api.listActions().then(setActions).catch((e) => toast(e.message, 'bad'));
  }, [toast]);

  async function run(a) {
    setConfirm(null);
    setRunning(a.id);
    try {
      const msg = await api.runAction(a.id);
      setResults((r) => ({ ...r, [a.id]: { ok: true, msg } }));
      toast(msg);
    } catch (e) {
      setResults((r) => ({ ...r, [a.id]: { ok: false, msg: e.message } }));
      toast(e.message, 'bad');
    } finally {
      setRunning(null);
    }
  }

  return (
    <>
      <PageHeader title="Cleanup" subtitle="One-click tools to free up disk space and RAM and keep Windows healthy." />
      <section className="grid-2">
        {actions.map((a) => (
          <div key={a.id} className="card action">
            <div className="action-icon" aria-hidden>
              {ICONS[a.id] || '★'}
            </div>
            <div className="action-body">
              <h3>{a.name}</h3>
              <p className="muted">{a.description}</p>
              {results[a.id] && <small className={results[a.id].ok ? 'good' : 'bad'}>{results[a.id].msg}</small>}
            </div>
            <button className="btn primary" disabled={!!running} onClick={() => (a.confirm ? setConfirm(a) : run(a))}>
              {running === a.id ? 'Running…' : 'Run'}
            </button>
          </div>
        ))}
      </section>

      {confirm && (
        <Modal
          title={confirm.name}
          onClose={() => setConfirm(null)}
          actions={
            <>
              <button className="btn ghost" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button className="btn primary" onClick={() => run(confirm)}>
                Yes, continue
              </button>
            </>
          }
        >
          <p>{confirm.confirm}</p>
        </Modal>
      )}
    </>
  );
}
