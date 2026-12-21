import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { type Core, useData } from '../data';
import { fmtG, isInSeason, isLive, isToday } from '../game';
import { useT, useVocab } from '../i18n';
import { toggleFlag, useStore } from '../store';
import { Icon } from '../components/Icon';
import { Bar, CheckCircle, Chip, Chips, Empty, ItemIcon, PageHeader, SearchBox } from '../components/ui';

type Tab = keyof Core['museum'];
const TABS: { v: Tab; label: string; icon: string; wing: string; color: string }[] = [
  { v: 'fish', label: 'Fish', icon: 'fish', wing: 'Fish Collection', color: 'blue' },
  { v: 'insects', label: 'Insects', icon: 'bug', wing: 'Insect Collection', color: 'green' },
  { v: 'critters', label: 'Critters', icon: 'shell', wing: 'Ocean Critter Collection', color: 'teal' },
  { v: 'artifacts', label: 'Artifacts', icon: 'museum', wing: 'Artifact Collection', color: 'orange' },
  { v: 'gems', label: 'Gems', icon: 'star', wing: 'Gem Collection', color: 'purple' },
  { v: 'fossils', label: 'Fossils', icon: 'paw', wing: 'Fossil Collection', color: 'red' },
];
const LIVING: Tab[] = ['fish', 'insects', 'critters'];

export default function Museum() {
  const { core, idx } = useData();
  const t = useT();
  const v = useVocab();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'fish';
  const filter = params.get('f') || '';
  const [q, setQ] = useState('');
  const donated = useStore((s) => s.donated);
  const date = useStore((s) => s.date);
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const living = LIVING.includes(tab);
  const meta = TABS.find((tb) => tb.v === tab)!;
  const ids = core.museum[tab];
  const doneTotal = Object.values(core.museum).flat().filter((id) => donated[id]).length;
  const doneTab = ids.filter((id) => donated[id]).length;

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return ids
      .filter((id) => {
        const it = core.items[id];
        if (!it) return false;
        if (needle && !it.n.toLowerCase().includes(needle)) return false;
        const c = idx.critterById.get(id);
        if (filter === 'now') return c ? isLive(c, date) : false;
        if (filter === 'today') return c ? isToday(c, date) : false;
        if (filter.startsWith('s')) return c ? isInSeason(c, Number(filter.slice(1))) : false;
        if (filter === 'missing') return !donated[id];
        return true;
      })
      .sort((a, b) => core.items[a].n.localeCompare(core.items[b].n));
  }, [ids, q, filter, date, donated, core, idx]);

  return (
    <div className="page">
      <PageHeader
        icon="museum"
        color="teal"
        title={t('Museum Almanac')}
        sub={t("{a} of {b} Donated to Scott's Museum", { a: doneTotal, b: idx.totals.museum })}
      >
        <SearchBox value={q} onChange={setQ} placeholder={t('Search {x}…', { x: t(meta.label).toLowerCase() })} />
      </PageHeader>
      <Chips>
        {TABS.map((tb) => (
          <Chip key={tb.v} active={tab === tb.v} onClick={() => set('tab', tb.v)} icon={tb.icon} color={tb.color}>
            {t(tb.label)} <span className="chip-count">{core.museum[tb.v].filter((id) => donated[id]).length}/{core.museum[tb.v].length}</span>
          </Chip>
        ))}
      </Chips>
      <section className={`wing-card bg-${meta.color}`}>
        <span className="hero-icon">
          <Icon name={meta.icon} size={34} />
        </span>
        <div className="wing-body">
          <div className="row between">
            <h2>{t(meta.wing)}</h2>
            <b className="wing-count">
              {doneTab} / {ids.length}
            </b>
          </div>
          <Bar value={doneTab} max={ids.length} color="rgba(255,255,255,.85)" />
        </div>
      </section>
      <Chips>
        {living && (
          <>
            <Chip active={filter === 'now'} onClick={() => set('f', filter === 'now' ? '' : 'now')} color="red" icon="clock">
              {t('Right Now')}
            </Chip>
            <Chip active={filter === 'today'} onClick={() => set('f', filter === 'today' ? '' : 'today')} color="orange" icon="calendar">
              {t('Today')}
            </Chip>
            {[0, 1, 2, 3].map((i) => (
              <Chip key={i} active={filter === 's' + i} onClick={() => set('f', filter === 's' + i ? '' : 's' + i)} color={`season${i}`}>
                {v.seasonShort(i)}
              </Chip>
            ))}
          </>
        )}
        <Chip active={filter === 'missing'} onClick={() => set('f', filter === 'missing' ? '' : 'missing')} color="green" icon="eyeOff">
          {t('Missing')}
        </Chip>
      </Chips>
      <div className="grid-3">
        {list.map((id) => {
          const it = core.items[id];
          const c = idx.critterById.get(id);
          const now = c && isLive(c, date);
          const today = c && !now && isToday(c, date);
          const on = !!donated[id];
          return (
            <Link key={id} to={`/item/${id}`} className={`museum-card ${on ? 'done' : ''}`}>
              <div className="museum-card-top">
                {now ? <span className="tag now">{t('NOW')}</span> : today ? <span className="dot blue" title={t('Available today')} /> : c ? <span className="dot" /> : <span />}
                <CheckCircle on={on} onClick={() => toggleFlag('donated', id)} dashed size={30} label={t('Donated {name}', { name: it.n })} />
              </div>
              <ItemIcon id={id} size={68} />
              <b className="clamp-2">{it.n}</b>
              <span className="gold small">{fmtG(it.p)}</span>
            </Link>
          );
        })}
      </div>
      {!list.length && <Empty>{t(filter === 'missing' ? 'Everything here is donated! 🎉' : 'Nothing matches.')}</Empty>}
    </div>
  );
}
