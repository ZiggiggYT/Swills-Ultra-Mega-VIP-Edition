import React, { useState } from 'react';
import { api } from '../api.js';
import { PageHeader, TweakCard } from '../components/ui.jsx';

function quality(ms) {
  if (ms === null) return ['bad', 'No reply'];
  if (ms < 30) return ['good', 'Excellent'];
  if (ms < 60) return ['info', 'Good'];
  if (ms < 100) return ['warn', 'OK'];
  return ['bad', 'Poor'];
}

export default function Network({ tweaks, busy, toggleTweak, toast }) {
  const [results, setResults] = useState(null);
  const [testing, setTesting] = useState(false);
  const netTweaks = tweaks.filter((t) => t.category === 'network');

  async function test() {
    setTesting(true);
    try {
      setResults(await api.ping());
    } catch (e) {
      toast(e.message, 'bad');
    } finally {
      setTesting(false);
    }
  }

  async function flush() {
    try {
      toast(await api.runAction('flush-dns'));
    } catch (e) {
      toast(e.message, 'bad');
    }
  }

  return (
    <>
      <PageHeader title="Network" subtitle="Test your connection and apply tweaks for lower, steadier ping.">
        <button className="btn ghost" onClick={flush}>
          Flush DNS
        </button>
        <button className="btn primary" onClick={test} disabled={testing}>
          {testing ? 'Testing…' : 'Run ping test'}
        </button>
      </PageHeader>

      <section className="grid-3">
        {(results || [{ name: 'Cloudflare' }, { name: 'Google' }, { name: 'Quad9' }]).map((r) => {
          const [tone, label] = results ? quality(r.avg) : ['muted', '—'];
          return (
            <div key={r.name} className="card ping">
              <small>{r.name}</small>
              <strong className={tone}>{results ? (r.avg === null ? '—' : `${r.avg} ms`) : '— ms'}</strong>
              <span className={`badge ${tone}`}>{label}</span>
              {results && (
                <small className="muted">
                  jitter {r.jitter} ms · loss {r.loss}%
                </small>
              )}
            </div>
          );
        })}
      </section>

      <h2 className="section-title">Network tweaks</h2>
      <div className="stack">
        {netTweaks.map((t) => (
          <TweakCard key={t.id} tweak={t} busy={busy.has(t.id)} onToggle={toggleTweak} />
        ))}
      </div>
    </>
  );
}
