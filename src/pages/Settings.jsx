import React, { useState } from 'react';
import { api, isDemo } from '../api.js';
import { Modal, PageHeader } from '../components/ui.jsx';

export default function Settings({ tweaks, refresh, toast }) {
  const [confirm, setConfirm] = useState(false);
  const [working, setWorking] = useState(false);
  const changed = tweaks.filter((t) => t.backedUp).length;

  async function revertAll() {
    setConfirm(false);
    setWorking(true);
    try {
      await api.revertAll();
      toast('All FrameFree changes have been undone. Restart your PC to finish.');
    } catch (e) {
      toast(e.message, 'bad');
    } finally {
      setWorking(false);
      refresh();
    }
  }

  async function openData() {
    try {
      await api.openData();
    } catch (e) {
      toast(e.message, 'bad');
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Undo changes and learn what FrameFree does." />

      <section className="grid-2">
        <div className="card">
          <h3 className="card-title">Undo everything</h3>
          <p className="muted">
            Puts every setting FrameFree changed back to exactly what it was before ({changed} system tweak{changed === 1 ? '' : 's'} currently changed, plus any per-game tweaks).
          </p>
          <button className="btn danger" disabled={working} onClick={() => setConfirm(true)}>
            {working ? 'Reverting…' : 'Revert all changes'}
          </button>
        </div>
        <div className="card">
          <h3 className="card-title">Backups</h3>
          <p className="muted">Original values are saved to backups.json in FrameFree's data folder before anything is changed.</p>
          <button className="btn ghost" onClick={openData} disabled={isDemo}>
            Open data folder
          </button>
        </div>
      </section>

      <div className="card about">
        <h3 className="card-title">About FrameFree</h3>
        <p>
          FrameFree is a free, open-source gaming optimizer. It only uses standard, documented Windows settings (power plans, registry
          options, Game Mode and so on). It never installs drivers, overclocks hardware or touches anti-cheat. Every tweak is reversible.
        </p>
        <p className="muted">
          Real-world gains depend on your hardware: a PC that is already well set up may see little difference, while a fresh or cluttered
          Windows install often improves noticeably. Run your own before/after test in the games you play.
        </p>
      </div>

      {confirm && (
        <Modal
          title="Revert all changes?"
          onClose={() => setConfirm(false)}
          actions={
            <>
              <button className="btn ghost" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button className="btn danger" onClick={revertAll}>
                Revert everything
              </button>
            </>
          }
        >
          <p>This restores every setting FrameFree changed to its original value.</p>
        </Modal>
      )}
    </>
  );
}
