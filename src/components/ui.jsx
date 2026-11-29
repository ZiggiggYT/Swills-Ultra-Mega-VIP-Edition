import React from 'react';

export function Toggle({ on, busy, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`toggle ${on ? 'on' : ''} ${busy ? 'busy' : ''}`}
      disabled={busy}
      onClick={() => onChange(!on)}
    >
      <span className="knob" />
    </button>
  );
}

export function Badge({ tone = 'muted', children, title }) {
  return (
    <span className={`badge ${tone}`} title={title}>
      {children}
    </span>
  );
}

const IMPACT = { high: ['good', 'High impact'], medium: ['info', 'Medium impact'], low: ['muted', 'Low impact'] };

export function TweakCard({ tweak, busy, onToggle }) {
  const [tone, label] = IMPACT[tweak.impact] || IMPACT.low;
  return (
    <div className={`card tweak ${tweak.enabled ? 'enabled' : ''}`}>
      <div className="tweak-main">
        <div className="tweak-title">
          <h3>{tweak.name}</h3>
          <div className="badges">
            <Badge tone={tone}>{label}</Badge>
            {tweak.recommended && <Badge tone="accent">Recommended</Badge>}
            {tweak.restart && <Badge tone="warn" title="Takes full effect after restart or sign-out">Restart</Badge>}
            {tweak.laptop && <Badge tone="warn" title="Uses more battery on laptops">Battery</Badge>}
          </div>
        </div>
        <p>{tweak.description}</p>
      </div>
      <Toggle on={tweak.enabled} busy={busy} label={tweak.name} onChange={(v) => onToggle(tweak, v)} />
    </div>
  );
}

export function Ring({ value, size = 160, stroke = 14, label, sub }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${label}: ${pct}%`}>
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      <div className="ring-text">
        <strong>{pct}%</strong>
        <span>{sub}</span>
      </div>
    </div>
  );
}

export function Meter({ label, value, suffix = '%', detail }) {
  const tone = value > 85 ? 'bad' : value > 65 ? 'warn' : 'good';
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <strong>
          {value}
          {suffix}
        </strong>
      </div>
      <div className="meter-track">
        <div className={`meter-fill ${tone}`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      {detail && <small>{detail}</small>}
    </div>
  );
}

export function Modal({ title, children, onClose, actions }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">{actions}</div>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="page-header-actions">{children}</div>
    </header>
  );
}
