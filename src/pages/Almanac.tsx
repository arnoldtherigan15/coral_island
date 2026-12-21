import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { type Crop, useData } from '../data';
import { cropProfit, eventsOn, fmt, fmtG, fmtGpd, priceAt, RANKS } from '../game';
import { useT, useVocab } from '../i18n';
import { setUi, toggleFlag, useStore } from '../store';
import { Icon, SEASON_ICON } from '../components/Icon';
import { Avatar, Bar, CheckCircle, Chip, Chips, Empty, ItemIcon, PageHeader, SearchBox } from '../components/ui';
import { ArtisanTab, CraftingTab } from './Crafting';

type Tab = 'crops' | 'cooking' | 'crafting' | 'artisan' | 'calendar' | 'search';

export default function Almanac() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'crops';
  const t = useT();
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    barRef.current?.querySelector('.active')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [tab]);
  return (
    <div className="page">
      <PageHeader icon="book" color="yellow" title={t('Almanac')} sub={t('Crops, Kitchen, Calendar & Search')} />
      <div className="tabbar" ref={barRef}>
        {(
          [
            ['crops', 'Crops', 'leaf'],
            ['cooking', 'Cooking', 'pot'],
            ['crafting', 'Crafting', 'hammer'],
            ['artisan', 'Artisan', 'sun'],
            ['calendar', 'Calendar', 'calendar'],
            ['search', 'Search', 'search'],
          ] as [Tab, string, string][]
        ).map(([k, label, icon]) => (
          <button key={k} className={`tap ${tab === k ? 'active' : ''}`} onClick={() => setParams({ tab: k }, { replace: true })}>
            <Icon name={icon} size={18} />
            {t(label)}
          </button>
        ))}
        <Link to="/map" className="tap">
          <Icon name="pin" size={18} />
          {t('Map')}
        </Link>
      </div>
      <Link to="/planner" className="planner-cta tap">
        <span className="app-tile sm bg-green">
          <Icon name="calendar" size={24} />
        </span>
        <span className="row-text">
          <b>{t('Season Planner')}</b>
          <small>{t('Which seeds to buy & how to sell them for max profit')}</small>
        </span>
        <Icon name="chevron" size={20} />
      </Link>
      {tab === 'crops' && <Crops />}
      {tab === 'cooking' && <Cooking />}
      {tab === 'crafting' && <CraftingTab />}
      {tab === 'artisan' && <ArtisanTab />}
      {tab === 'calendar' && <Calendar />}
      {tab === 'search' && <Search />}
    </div>
  );
}

const KIND_LABEL: Record<Crop['k'], string> = { crop: 'Land Crops', underwater: 'Underwater', fruitPlant: 'Fruit Plants', fruitTree: 'Fruit Trees' };
const QCOLOR = ['base', 'bronze', 'silver', 'gold', 'osmium'];

function Crops() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const quality = useStore((s) => s.ui.quality);
  const shipped = useStore((s) => s.shipped);
  const [kind, setKind] = useState<Crop['k'] | 'all'>('all');
  const [season, setSeason] = useState<number | null>(null);
  const [unshipped, setUnshipped] = useState(false);
  const [myRank, setMyRank] = useState(false);
  const rank = useStore((s) => s.rank);
  const rankIdx = RANKS.indexOf(rank);
  const rows = useMemo(
    () =>
      core.crops
        .filter((c) => (kind === 'all' || c.k === kind) && (season === null || c.s.includes(season)) && (!unshipped || !shipped[c.id]) && (!myRank || (c.rk ?? 0) <= rankIdx))
        .map((c) => ({ c, p: cropProfit(c, core.items[c.id], quality) }))
        .sort((a, b) => b.p.gpd - a.p.gpd),
    [core, kind, season, quality, unshipped, shipped, myRank, rankIdx],
  );
  const max = rows[0]?.p.gpd || 1;
  const seasonsLabel = (c: Crop) => (c.s.length === 4 ? t('All year') : c.s.map((s) => v.seasonShort(s)).join('/'));
  return (
    <>
      <Chips>
        {[0, 1, 2, 3, 4].map((i) => (
          <Chip key={i} active={quality === i} onClick={() => setUi('quality', i)} color={`q${i}`}>
            {i > 0 && '★ '}
            {v.quality(i)}
          </Chip>
        ))}
      </Chips>
      <Chips>
        <Chip active={kind === 'all'} onClick={() => setKind('all')} color="mint">
          {t('All')}
        </Chip>
        {(Object.keys(KIND_LABEL) as Crop['k'][]).map((k) => (
          <Chip key={k} active={kind === k} onClick={() => setKind(k)} color="mint">
            {t(KIND_LABEL[k])}
          </Chip>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <Chip key={i} active={season === i} onClick={() => setSeason(season === i ? null : i)} color={`season${i}`}>
            {v.seasonShort(i)}
          </Chip>
        ))}
        <Chip active={myRank} onClick={() => setMyRank(!myRank)} color="coral" icon="lock">
          {t('Rank {r} only', { r: rank })}
        </Chip>
        <Chip active={unshipped} onClick={() => setUnshipped(!unshipped)} color="green" icon="box">
          {t('Not shipped')}
        </Chip>
      </Chips>
      <div className="section-title">
        <h3 className="gold-title">
          <Icon name="crown" size={26} /> {t('Top Harvest Profits ({q})', { q: v.quality(quality) })}
        </h3>
        <span className="muted strong">{t('{n} crops', { n: rows.length })}</span>
      </div>
      <div className="podium">
        {rows.slice(0, 3).map(({ c, p }, i) => (
          <Link key={c.id} to={`/item/${c.id}`} className={`podium-card tap ${i === 0 ? 'first' : ''}`}>
            <div className="row between">
              <span className={`rank-tag r${i + 1}`}>#{i + 1}</span>
              <CheckCircle on={!!shipped[c.id]} onClick={() => toggleFlag('shipped', c.id)} dashed size={28} label={t('Shipped')} />
            </div>
            <span className="icon-box lg">
              <ItemIcon id={c.id} size={64} />
            </span>
            <b className="ellipsis">{core.items[c.id]?.n}</b>
            <span className="gold big">{fmtGpd(p.gpd)}</span>
            <span className="muted small">{seasonsLabel(c)}</span>
            <RankTag rk={c.rk} rankIdx={rankIdx} />
          </Link>
        ))}
      </div>
      <div className="list stagger">
        {rows.slice(3).map(({ c, p }) => (
          <Link key={c.id} to={`/item/${c.id}`} className="crop-row tap">
            <span className="icon-box">
              <ItemIcon id={c.id} size={52} />
            </span>
            <div className="crop-mid">
              <b className="ellipsis">
                {core.items[c.id]?.n} <RankTag rk={c.rk} rankIdx={rankIdx} />
              </b>
              <span className="muted small ellipsis">
                {seasonsLabel(c)} · {c.fy ?? c.g}d{c.rg ? ` +${c.rg}d` : ''} · {t('{n} g seed', { n: fmt(c.cost) })}
              </span>
              <Bar value={Math.max(0, p.gpd)} max={max} color="var(--yellow)" />
            </div>
            <div className="crop-right">
              <span className="gold">{fmtGpd(p.gpd)}</span>
              <span className="muted">{fmtG(priceAt(core.items[c.id], quality))}</span>
            </div>
            <CheckCircle on={!!shipped[c.id]} onClick={() => toggleFlag('shipped', c.id)} dashed size={32} label={t('Shipped')} />
          </Link>
        ))}
      </div>
      <p className="muted small footnote">
        {t("g/d = profit per day over the crop's growing window (sell × harvests − seeds). Fruit trees & plants show steady-state yield per day.")}
      </p>
    </>
  );
}

function Cooking() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const cooked = useStore((s) => s.cooked);
  const quality = useStore((s) => s.ui.quality);
  const [u, setU] = useState<string>('all');
  const [hideDone, setHideDone] = useState(false);
  const [q, setQ] = useState('');
  const utensils = [...new Set(core.recipes.map((r) => r.u))];
  const done = core.recipes.filter((r) => cooked[r.id]).length;
  const needle = q.trim().toLowerCase();
  const list = core.recipes.filter((r) => {
    if (u !== 'all' && r.u !== u) return false;
    if (hideDone && cooked[r.id]) return false;
    if (!needle) return true;
    const it = core.items[r.id];
    return it?.n.toLowerCase().includes(needle) || r.ing.some((i) => (i.id ? core.items[i.id]?.n : i.n)?.toLowerCase().includes(needle));
  });
  return (
    <>
      <section className="wing-card bg-yellow">
        <span className="hero-icon">
          <Icon name="pot" size={32} />
        </span>
        <div className="wing-body">
          <div className="row between">
            <h2>{t('Kitchen Journal')}</h2>
            <b className="wing-count">
              {done} / {core.recipes.length}
            </b>
          </div>
          <Bar value={done} max={core.recipes.length} color="rgba(255,255,255,.85)" />
        </div>
      </section>
      <SearchBox value={q} onChange={setQ} placeholder={t('Search dishes or ingredients…')} />
      <Chips>
        <Chip active={u === 'all'} onClick={() => setU('all')} color="mint">
          {t('All')}
        </Chip>
        {utensils.map((x) => (
          <Chip key={x} active={u === x} onClick={() => setU(x)} color="mint">
            {v.word(x)}
          </Chip>
        ))}
        <Chip active={hideDone} onClick={() => setHideDone(!hideDone)} color="green" icon="eyeOff">
          {t('Not cooked')}
        </Chip>
      </Chips>
      <div className="list">
        {list.map((r) => {
          const it = core.items[r.id];
          return (
            <Link key={r.id} to={`/item/${r.id}`} className={`recipe-row tap ${cooked[r.id] ? 'done' : ''}`}>
              <span className="icon-box">
                <ItemIcon id={r.id} size={52} />
              </span>
              <div className="crop-mid">
                <b className="ellipsis">{it?.n}</b>
                <span className="muted small">
                  {v.word(r.u)} · {fmtG(priceAt(it, quality))}
                </span>
                <div className="ing-strip">
                  {r.ing.map((i, k) => (
                    <span key={k} className="ing" title={i.id ? core.items[i.id]?.n : i.or ? i.or.map((x) => core.items[x]?.n).join(' / ') : i.n}>
                      <ItemIcon id={i.id ?? i.or?.[0]} icon={i.i} size={24} />
                      {i.a > 1 && <small>×{i.a}</small>}
                    </span>
                  ))}
                </div>
              </div>
              <CheckCircle on={!!cooked[r.id]} onClick={() => toggleFlag('cooked', r.id)} dashed size={32} label={t('Cooked')} />
            </Link>
          );
        })}
      </div>
      {!list.length && <Empty>{t('No recipes match.')}</Empty>}
    </>
  );
}

function Calendar() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const date = useStore((s) => s.date);
  const [s, setS] = useState(date.s);
  const [sel, setSel] = useState<number>(s === date.s ? date.d : 1);
  const events = eventsOn(core, s, sel);
  return (
    <>
      <Chips>
        {[0, 1, 2, 3].map((i) => (
          <Chip key={i} active={s === i} onClick={() => setS(i)} color={`season${i}`} icon={SEASON_ICON[i]}>
            {v.season(i)}
          </Chip>
        ))}
      </Chips>
      <div className="calendar">
        {[1, 2, 3, 4, 5, 6, 7].map((w) => (
          <span key={w} className="cal-wd">
            {v.weekday(w)}
          </span>
        ))}
        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
          const ev = eventsOn(core, s, d);
          const fest = ev.find((e) => e.kind === 'fest');
          const bd = ev.find((e) => e.kind === 'bday');
          const isToday = s === date.s && d === date.d;
          return (
            <button key={d} className={`cal-day ${isToday ? 'today' : ''} ${sel === d ? 'sel' : ''} ${fest ? 'fest' : ''}`} onClick={() => setSel(d)}>
              <span className="cal-num">{d}</span>
              {bd && bd.kind === 'bday' && <Avatar npc={bd.npc} size={28} />}
              {fest && <Icon name="sparkle" size={14} className="cal-fest" />}
            </button>
          );
        })}
      </div>
      <h3 className="cal-title">
        {v.season(s)} {sel}
      </h3>
      {!events.length && <Empty>{t('Nothing special this day.')}</Empty>}
      <div className="list">
        {events.map((e, i) =>
          e.kind === 'bday' ? (
            <Link key={i} to={`/townies/${e.npc.key}`} className="event-row">
              <Avatar npc={e.npc} size={52} ring="var(--orange)" />
              <div>
                <b>{t("{name}'s birthday", { name: e.npc.name })}</b>
                <span className="muted small ellipsis">
                  {t('Loves:')}{' '}
                  {e.npc.g.love
                    .slice(0, 3)
                    .map((g) => (typeof g === 'string' ? core.items[g]?.n : g.n))
                    .join(', ')}
                </span>
              </div>
              <Icon name="chevron" size={18} />
            </Link>
          ) : (
            <div key={i} className="event-row fest">
              <span className="app-tile sm bg-coral">
                <Icon name="sparkle" size={24} />
              </span>
              <div>
                <b>{v.word(e.f.n)}</b>
                <span className="muted small">
                  {e.f.end ? `${v.seasonShort(e.f.s)} ${e.f.d}–${e.f.end} · ` : ''}
                  {e.f.time} · {v.word(e.f.loc)}
                </span>
              </div>
            </div>
          ),
        )}
      </div>
    </>
  );
}

function Search() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const res = useMemo(() => {
    if (needle.length < 2) return { npcs: [], items: [] as string[] };
    const npcs = core.npcs.filter((n) => n.name.toLowerCase().includes(needle));
    const items = Object.entries(core.items)
      .filter(([, it]) => it.n.toLowerCase().includes(needle))
      .sort(([, a], [, b]) => Number(!a.n.toLowerCase().startsWith(needle)) - Number(!b.n.toLowerCase().startsWith(needle)) || a.n.length - b.n.length)
      .slice(0, 80)
      .map(([id]) => id);
    return { npcs, items };
  }, [core, needle]);
  return (
    <>
      <SearchBox value={q} onChange={setQ} placeholder={t('Search any item, fish, dish or villager…')} />
      {needle.length < 2 && <Empty>{t('Type at least 2 letters. Search covers {a} items and {b} townies.', { a: fmt(Object.keys(core.items).length), b: core.npcs.length })}</Empty>}
      <div className="list">
        {res.npcs.map((n) => (
          <Link key={n.key} to={`/townies/${n.key}`} className="event-row">
            <Avatar npc={n} size={48} />
            <div>
              <b>{n.name}</b>
              <span className="muted small">{t('Townie')}{n.bd ? ` · ${t('Birthday {d}', { d: `${v.seasonShort(n.bd.s)} ${n.bd.d}` })}` : ''}</span>
            </div>
            <Icon name="chevron" size={18} />
          </Link>
        ))}
        {res.items.map((id) => {
          const it = core.items[id];
          return (
            <Link key={id} to={`/item/${id}`} className="event-row">
              <span className="icon-box">
                <ItemIcon id={id} size={40} />
              </span>
              <div>
                <b>{it.n}</b>
                <span className="muted small">
                  {v.word(it.c).replace(/([a-z])([A-Z])/g, '$1 $2')} · {fmtG(it.p)}
                </span>
              </div>
              <Icon name="chevron" size={18} />
            </Link>
          );
        })}
      </div>
      {needle.length >= 2 && !res.items.length && !res.npcs.length && <Empty>{t('No results for “{q}”.', { q })}</Empty>}
    </>
  );
}

function RankTag({ rk, rankIdx }: { rk?: number; rankIdx: number }) {
  if (!rk || rk <= rankIdx) return null;
  return (
    <span className="rank-lock">
      <Icon name="lock" size={11} /> {RANKS[rk]}
    </span>
  );
}
