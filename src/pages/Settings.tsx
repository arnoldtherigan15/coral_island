import { useRef, useState } from 'react';
import { iconUrl, portraitUrl, useData } from '../data';
import { RANK_TITLE, RANKS } from '../game';
import { defaultState, getState, replaceState, setDate, setState, setUi, type Theme, useStore } from '../store';
import { Icon } from '../components/Icon';
import { DetailHeader, Segmented } from '../components/ui';

export default function Settings() {
  const { core } = useData();
  const theme = useStore((s) => s.ui.theme);
  const rank = useStore((s) => s.rank);
  const year = useStore((s) => s.date.y);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [dl, setDl] = useState<{ done: number; total: number } | null>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `coral-pal-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('Backup downloaded.');
  };
  const importData = async (f: File) => {
    try {
      const json = JSON.parse(await f.text());
      if (typeof json !== 'object' || !json || !('date' in json)) throw new Error('bad');
      replaceState(json);
      setMsg('Backup restored ✓');
    } catch {
      setMsg('That file is not a Coral Pal backup.');
    }
  };
  const reset = () => {
    if (confirm('Erase all progress (altars, museum, gifts, crops, cooking)? This cannot be undone.')) {
      setState(() => ({ ...defaultState, ui: getState().ui }));
      setMsg('Progress reset.');
    }
  };
  const downloadAll = async () => {
    const urls = [
      ...new Set(Object.values(core.items).map((i) => i.i).filter(Boolean).map((i) => iconUrl(i))),
      ...core.npcs.filter((n) => n.img).map((n) => portraitUrl(n.img)),
    ];
    setDl({ done: 0, total: urls.length });
    let done = 0;
    const queue = [...urls];
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        while (queue.length) {
          const u = queue.pop()!;
          try {
            await fetch(u);
          } catch {
            /* ignore */
          }
          done++;
          if (done % 20 === 0 || done === urls.length) setDl({ done, total: urls.length });
        }
      }),
    );
    setMsg('All pictures saved for offline use ✓');
  };

  return (
    <div className="page">
      <DetailHeader title="Settings" />
      <section className="card">
        <h3>Appearance</h3>
        <Segmented<Theme>
          value={theme}
          onChange={(v) => setUi('theme', v)}
          options={[
            { v: 'system', label: 'System' },
            { v: 'dark', label: 'Dark' },
            { v: 'light', label: 'Light' },
          ]}
        />
      </section>
      <section className="card">
        <h3>Your Island</h3>
        <span className="field-label">Town rank</span>
        <div className="rank-picker">
          {RANKS.map((r) => (
            <button key={r} className={r === rank ? 'active' : ''} onClick={() => setState((s) => ({ ...s, rank: r }))}>
              {r}
            </button>
          ))}
        </div>
        <p className="muted small">{RANK_TITLE[rank]}</p>
        <span className="field-label">Year</span>
        <div className="stepper">
          <button className="round-btn sm" onClick={() => setDate({ y: Math.max(1, year - 1) })} aria-label="Previous year">
            <Icon name="minus" size={18} />
          </button>
          <b>Year {year}</b>
          <button className="round-btn sm" onClick={() => setDate({ y: year + 1 })} aria-label="Next year">
            <Icon name="plus" size={18} />
          </button>
        </div>
      </section>
      <section className="card">
        <h3>Offline</h3>
        <p className="muted small">The app works offline after the first visit. Save every picture now so nothing is missing in-game without internet (~11 MB).</p>
        <button className="btn" onClick={downloadAll} disabled={!!dl && dl.done < dl.total}>
          <Icon name="download" size={20} /> {dl ? (dl.done < dl.total ? `Saving ${dl.done}/${dl.total}…` : 'Saved ✓') : 'Save all pictures'}
        </button>
      </section>
      <section className="card">
        <h3>Backup</h3>
        <p className="muted small">Progress is stored on this device only. Export a backup to move it to another phone.</p>
        <div className="btn-row">
          <button className="btn" onClick={exportData}>
            <Icon name="download" size={20} /> Export
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={20} /> Import
          </button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
        </div>
        <button className="btn danger" onClick={reset}>
          <Icon name="trash" size={20} /> Reset progress
        </button>
        {msg && <p className="note">{msg}</p>}
      </section>
      <section className="card">
        <h3>Install on your phone</h3>
        <p className="muted small">
          <b>iPhone:</b> open in Safari → Share → <i>Add to Home Screen</i>.<br />
          <b>Android:</b> Chrome menu → <i>Install app</i>.
        </p>
      </section>
      <section className="card">
        <h3>About</h3>
        <p className="muted small">
          Coral Pal is an unofficial fan companion for Coral Island. Game data {core.version} (built {core.builtAt}) comes from the open-source{' '}
          <a href="https://coral.guide" target="_blank" rel="noreferrer">
            coral.guide
          </a>{' '}
          project; festival dates from the Coral Island Wiki. Coral Island and its assets belong to Stairway Games.
        </p>
      </section>
    </div>
  );
}
