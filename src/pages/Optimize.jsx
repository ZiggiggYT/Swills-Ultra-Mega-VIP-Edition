import React, { useState } from 'react';
import { PageHeader, TweakCard } from '../components/ui.jsx';

const TABS = [
  { id: 'fps', label: 'FPS & Performance' },
  { id: 'latency', label: 'Input latency' },
  { id: 'network', label: 'Network' },
];

export default function Optimize({ tweaks, loading, busy, toggleTweak }) {
  const [tab, setTab] = useState('fps');
  const list = tweaks.filter((t) => t.category === tab);

  return (
    <>
      <PageHeader title="Optimize" subtitle="Turn individual tweaks on or off. Turning one off restores exactly what you had before." />
      <div className="tabs" role="tablist">
        {TABS.map((t) => {
          const all = tweaks.filter((x) => x.category === t.id);
          const on = all.filter((x) => x.enabled).length;
          return (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label} <span className="count">{on}/{all.length}</span>
            </button>
          );
        })}
      </div>
      {loading ? (
        <p className="muted">Reading your current settings…</p>
      ) : (
        <div className="stack">
          {list.map((t) => (
            <TweakCard key={t.id} tweak={t} busy={busy.has(t.id)} onToggle={toggleTweak} />
          ))}
        </div>
      )}
    </>
  );
}
