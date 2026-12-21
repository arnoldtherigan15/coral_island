import { useRef, useState } from 'react';
import { iconUrl, portraitUrl, useData } from '../data';
import { RANK_TITLE, RANKS } from '../game';
import { defaultState, getState, replaceState, setDate, setState, setUi, type Theme, toggleFlag, useStore } from '../store';
import { Icon } from '../components/Icon';
import { CheckCircle, DetailHeader, ItemIcon, Segmented } from '../components/ui';
import { MACHINE_ITEM, PLAN_MACHINES } from '../planner';
import { type Lang, useT, useVocab } from '../i18n';

export default function Settings() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const theme = useStore((s) => s.ui.theme);
  const lang = useStore((s) => s.ui.lang);
  const unlocks = useStore((s) => s.unlocks);
  const plan = useStore((s) => s.ui.plan);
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
    setMsg(t('Backup downloaded.'));
  };
  const importData = async (f: File) => {
    try {
      const json = JSON.parse(await f.text());
      if (typeof json !== 'object' || !json || !('date' in json)) throw new Error('bad');
      replaceState(json);
      setMsg(t('Backup restored ✓'));
    } catch {
      setMsg(t('That file is not a Coral Pal backup.'));
    }
  };
  const reset = () => {
    if (confirm(t('Erase all progress (altars, museum, gifts, crops, cooking)? This cannot be undone.'))) {
      setState(() => ({ ...defaultState, ui: getState().ui }));
      setMsg(t('Progress reset.'));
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
    setMsg(t('All pictures saved for offline use ✓'));
  };

  return (
    <div className="page">
      <DetailHeader title={t('Settings')} />
      <section className="card">
        <h3>{t('Language')}</h3>
        <Segmented<Lang>
          value={lang}
          onChange={(x) => setUi('lang', x)}
          options={[
            { v: 'en', label: 'English' },
            { v: 'id', label: 'Bahasa Indonesia' },
          ]}
        />
        <p className="muted small">{t('Item names, descriptions and altars use the official in-game Indonesian translation.')}</p>
      </section>
      <section className="card">
        <h3>{t('Appearance')}</h3>
        <Segmented<Theme>
          value={theme}
          onChange={(v) => setUi('theme', v)}
          options={[
            { v: 'system', label: t('System') },
            { v: 'dark', label: t('Dark') },
            { v: 'light', label: t('Light') },
          ]}
        />
      </section>
      <section className="card">
        <h3>{t('Your Island')}</h3>
        <span className="field-label">{t('Town rank')}</span>
        <div className="rank-picker">
          {RANKS.map((r) => (
            <button key={r} className={r === rank ? 'active' : ''} onClick={() => setState((s) => ({ ...s, rank: r }))}>
              {r}
            </button>
          ))}
        </div>
        <p className="muted small">{v.word(RANK_TITLE[rank])}</p>
        <span className="field-label">{t('Year')}</span>
        <div className="stepper">
          <button className="round-btn sm" onClick={() => setDate({ y: Math.max(1, year - 1) })} aria-label={t('Previous year')}>
            <Icon name="minus" size={18} />
          </button>
          <b>{t('Year {y}', { y: year })}</b>
          <button className="round-btn sm" onClick={() => setDate({ y: year + 1 })} aria-label={t('Next year')}>
            <Icon name="plus" size={18} />
          </button>
        </div>
      </section>
      <section className="card">
        <h3>{t('Island Progress')}</h3>
        <p className="muted small">{t('Tick what you have unlocked in your game. Today and the Season Planner only suggest what you can actually use.')}</p>
        <div className="rows">
          <div role="button" className={`row-link unlock ${unlocks.underwater ? 'on' : ''}`} onClick={() => toggleFlag('unlocks', 'underwater')}>
            <span className="app-tile xs bg-teal">
              <Icon name="waves" size={18} />
            </span>
            <span className="row-text">
              <b>{t('Underwater farm')}</b>
              <small>{t('Merfolk Kingdom farm for underwater crops')}</small>
            </span>
            <CheckCircle on={!!unlocks.underwater} onClick={() => toggleFlag('unlocks', 'underwater')} size={28} />
          </div>
        </div>
        <span className="field-label">{t('Machines I own')}</span>
        <div className="rows">
          {PLAN_MACHINES.map((m) => {
            const on = plan.machines.includes(m);
            const toggle = () => setState((s) => ({ ...s, ui: { ...s.ui, plan: { ...s.ui.plan, machines: on ? s.ui.plan.machines.filter((x) => x !== m) : [...s.ui.plan.machines, m] } } }));
            return (
              <div role="button" key={m} className={`row-link unlock ${on ? 'on' : ''}`} onClick={toggle}>
                <span className="icon-box sm">
                  <ItemIcon id={MACHINE_ITEM[m]} size={30} />
                </span>
                <span className="row-text">
                  <b>{core.items[MACHINE_ITEM[m]]?.n ?? m}</b>
                </span>
                <CheckCircle on={on} onClick={toggle} size={28} />
              </div>
            );
          })}
        </div>
      </section>
      <section className="card">
        <h3>{t('Offline')}</h3>
        <p className="muted small">{t('The app works offline after the first visit. Save every picture now so nothing is missing in-game without internet (~11 MB).')}</p>
        <button className="btn" onClick={downloadAll} disabled={!!dl && dl.done < dl.total}>
          <Icon name="download" size={20} /> {dl ? (dl.done < dl.total ? t('Saving {a}/{b}…', { a: dl.done, b: dl.total }) : t('Saved ✓')) : t('Save all pictures')}
        </button>
      </section>
      <section className="card">
        <h3>{t('Backup')}</h3>
        <p className="muted small">{t('Progress is stored on this device only. Export a backup to move it to another phone.')}</p>
        <div className="btn-row">
          <button className="btn" onClick={exportData}>
            <Icon name="download" size={20} /> {t('Export')}
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={20} /> {t('Import')}
          </button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
        </div>
        <button className="btn danger" onClick={reset}>
          <Icon name="trash" size={20} /> {t('Reset progress')}
        </button>
        {msg && <p className="note">{msg}</p>}
      </section>
      <section className="card">
        <h3>{t('Install on your phone')}</h3>
        <p className="muted small">
          <b>iPhone:</b> {t('open in Safari → Share →')} <i>{t('Add to Home Screen')}</i>.<br />
          <b>Android:</b> {t('Chrome menu →')} <i>{t('Install app')}</i>.
        </p>
      </section>
      <section className="card">
        <h3>{t('About')}</h3>
        {lang === 'id' ? (
          <p className="muted small">
            Coral Pal adalah aplikasi pendamping tidak resmi buatan penggemar untuk Coral Island. Data game {core.version} (dibuat {core.builtAt}) diambil dari proyek open-source{' '}
            <a href="https://coral.guide" target="_blank" rel="noreferrer">
              coral.guide
            </a>
            ; tanggal festival dari Coral Island Wiki. Coral Island dan asetnya milik Stairway Games.
          </p>
        ) : (
        <p className="muted small">
          Coral Pal is an unofficial fan companion for Coral Island. Game data {core.version} (built {core.builtAt}) comes from the open-source{' '}
          <a href="https://coral.guide" target="_blank" rel="noreferrer">
            coral.guide
          </a>{' '}
          project; festival dates from the Coral Island Wiki. Coral Island and its assets belong to Stairway Games.
        </p>
        )}
      </section>
    </div>
  );
}
