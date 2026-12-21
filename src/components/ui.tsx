import { type ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { iconUrl, portraitUrl, useData } from '../data';
import { Icon } from './Icon';

export function ItemIcon({ id, icon, size = 40, className = '' }: { id?: string; icon?: string | null; size?: number; className?: string }) {
  const { core } = useData();
  const src = icon ?? (id ? core.items[id]?.i : null);
  const [bad, setBad] = useState(false);
  const [ok, setOk] = useState(false);
  if (!src || bad) return <span className={`item-icon ph ${className}`} style={{ width: size, height: size }}><Icon name="grid" size={size * 0.5} /></span>;
  return (
    <img
      className={`item-icon ${ok ? 'loaded' : 'shimmer'} ${className}`}
      src={iconUrl(src)}
      width={size}
      height={size}
      loading="lazy"
      alt=""
      onLoad={() => setOk(true)}
      onError={() => setBad(true)}
    />
  );
}

export function Avatar({ npc, size = 64, ring }: { npc: { key: string; img: string | null; name: string }; size?: number; ring?: string }) {
  const [bad, setBad] = useState(false);
  const [ok, setOk] = useState(false);
  return (
    <span className={`avatar ${ok || bad || !npc.img ? '' : 'shimmer'}`} style={{ width: size, height: size, borderColor: ring }}>
      {npc.img && !bad ? (
        <img src={portraitUrl(npc.img)} alt="" loading="lazy" className={ok ? 'loaded' : 'loading'} onLoad={() => setOk(true)} onError={() => setBad(true)} />
      ) : (
        <span>{npc.name[0]}</span>
      )}
    </span>
  );
}

export function PageHeader({ icon, color, title, sub, action, children }: { icon: string; color: string; title: string; sub: ReactNode; action?: ReactNode; children?: ReactNode }) {
  // shrink the header once the page scrolls so a pinned search bar doesn't eat the screen
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    // hysteresis so the height change can't make it flicker around one scroll position
    const on = () => setCompact((c) => (c ? window.scrollY > 20 : window.scrollY > 90));
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`page-header ${compact ? 'compact' : ''}`}>
      <div className="page-header-row">
        <span className={`app-tile bg-${color}`}>
          <Icon name={icon} size={28} />
        </span>
        <div className="page-header-text">
          <h1>{title}</h1>
          <p>{sub}</p>
        </div>
        {action}
      </div>
      {children && <div className="page-header-extra">{children}</div>}
      <div className="rainbow" />
    </header>
  );
}

export function DetailHeader({ title, action }: { title: string; action?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="detail-header">
      <button className="round-btn" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} aria-label="Back">
        <Icon name="back" size={24} />
      </button>
      <h2>{title}</h2>
      <div className="detail-header-action">{action}</div>
    </header>
  );
}

export function RoundButton({ icon, onClick, label, active }: { icon: string; onClick: () => void; label: string; active?: boolean }) {
  return (
    <button className={`round-btn ${active ? 'active' : ''}`} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} size={22} />
    </button>
  );
}

export function Chips({ children }: { children: ReactNode }) {
  return <div className="chips">{children}</div>;
}

export function Chip({ active, onClick, children, color, icon }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string; icon?: string }) {
  return (
    <button className={`chip ${active ? 'active' : ''} ${color ? 'c-' + color : ''}`} onClick={onClick}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.v} className={o.v === value ? 'active' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Ring({ value, max, size = 96, stroke = 10, children, color = 'var(--accent-2)' }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(max ? Math.min(1, value / max) : 0));
    return () => cancelAnimationFrame(id);
  }, [value, max]);
  const pct = shown;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--ring-track)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-inner">{children}</div>
    </div>
  );
}

export function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  return (
    <div className="bar">
      <div style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%`, background: color }} />
    </div>
  );
}

export function Burst({ k }: { k: number }) {
  if (!k) return null;
  return (
    <span className="burst" key={k} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} style={{ ['--a' as string]: `${i * 45}deg` }} />
      ))}
    </span>
  );
}

export function useBurst() {
  const [k, setK] = useState(0);
  return [k, () => setK((x) => x + 1)] as const;
}

export function CheckCircle({ on, onClick, size = 30, dashed, label }: { on: boolean; onClick: () => void; size?: number; dashed?: boolean; label?: string }) {
  const [burst, fire] = useBurst();
  return (
    <button
      className={`check ${on ? 'on' : ''} ${dashed ? 'dashed' : ''}`}
      style={{ width: size, height: size }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.vibrate?.(on ? 6 : [8, 30, 12]);
        if (!on) fire();
        onClick();
      }}
      aria-pressed={on}
      aria-label={label || 'Toggle'}
    >
      {on && <Icon name="check" size={size * 0.6} className="check-mark" />}
      <Burst k={burst} />
    </button>
  );
}

export function Skeleton({ h = 20, w = '100%', r = 16 }: { h?: number; w?: number | string; r?: number }) {
  return <span className="skeleton" style={{ height: h, width: w, borderRadius: r }} />;
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="list">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel-row">
          <Skeleton h={56} w={56} r={16} />
          <div className="skel-lines">
            <Skeleton h={16} w="60%" />
            <Skeleton h={12} w="40%" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonPage() {
  return (
    <div className="page skeleton-page" aria-busy="true">
      <Skeleton h={300} r={30} />
      <Skeleton h={26} w="55%" r={10} />
      <div className="row" style={{ gap: 14 }}>
        <Skeleton h={190} w={190} r={26} />
        <Skeleton h={190} w={190} r={26} />
      </div>
      <Skeleton h={26} w="50%" r={10} />
      <div className="grid-2">
        <Skeleton h={220} r={26} />
        <Skeleton h={220} r={26} />
      </div>
    </div>
  );
}

export function SectionTitle({ title, sub, badge }: { title: string; sub?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="section-title">
      <div>
        <h3>{title}</h3>
        {sub && <p>{sub}</p>}
      </div>
      {badge && <span className="pill">{badge}</span>}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="search">
      <Icon name="search" size={22} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type="search" />
      {value && (
        <button onClick={() => onChange('')} aria-label="Clear">
          <Icon name="x" size={18} />
        </button>
      )}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function ToggleBar({ on, onClick, icon, label, onLabel, color = 'teal' }: { on: boolean; onClick: () => void; icon: string; label: string; onLabel: string; color?: string }) {
  const [burst, fire] = useBurst();
  return (
    <button
      className={`toggle-bar c-${color} ${on ? 'on' : ''}`}
      onClick={() => {
        navigator.vibrate?.(on ? 6 : [8, 30, 12]);
        if (!on) fire();
        onClick();
      }}
    >
      <Icon name={icon} size={26} />
      <span>{on ? onLabel : label}</span>
      <span className="toggle-bar-check">
        {on ? <Icon name="check" size={20} className="check-mark" /> : null}
        <Burst k={burst} />
      </span>
    </button>
  );
}
